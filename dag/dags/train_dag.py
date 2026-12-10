import os
from datetime import datetime, timedelta

import boto3
from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.providers.amazon.aws.operators.ecs import EcsRunTaskOperator

AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-2")
CLUSTER_NAME = os.getenv("ECS_CLUSTER", "default")
TRAINER_TASK_DEF = os.getenv("TRAINER_TASK_DEF", "visioscribe-trainer-task:1")
MODEL_SERVICE = os.getenv("MODEL_SERVICE", "visioscribe-model")

SUBNETS = [
    s.strip()
    for s in os.getenv("ECS_SUBNETS", "subnet-05c26288cc8d0a6c3").split(",")
    if s.strip()
]
SECURITY_GROUPS = [
    sg.strip()
    for sg in os.getenv("ECS_SECURITY_GROUPS", "sg-0edb672f3f5a86806").split(",")
    if sg.strip()
]

default_args = {
    "owner": "airflow",
    # Start next week (Dec 17, 2026) so no training run executes today (Dec 10, 2026)
    "start_date": datetime(2026, 12, 17, 0, 0, 0),
    "retries": 0,
}


def force_service_update():
    """Trigger a rolling ECS Fargate redeployment so the model server loads the newest MLflow weights."""
    client = boto3.client("ecs", region_name=AWS_REGION)
    response = client.update_service(
        cluster=CLUSTER_NAME,
        service=MODEL_SERVICE,
        forceNewDeployment=True,
    )
    print(f"Update Service Triggered: {response}")


with DAG(
    dag_id="train_and_deploy_pipeline",
    description="Weekly BLIP retraining on AWS ECS Fargate followed by model service redeployment",
    default_args=default_args,
    schedule_interval=timedelta(weeks=1),
    catchup=False,
    tags=["visioscribe", "mlops", "retraining"],
) as dag:
    train_model = EcsRunTaskOperator(
        task_id="train_new_model",
        cluster=CLUSTER_NAME,
        task_definition=TRAINER_TASK_DEF,
        launch_type="FARGATE",
        network_configuration={
            "awsvpcConfiguration": {
                "subnets": SUBNETS,
                "securityGroups": SECURITY_GROUPS,
                "assignPublicIp": "ENABLED",
            }
        },
        overrides={},
        aws_conn_id="aws_default",
        region_name=AWS_REGION,
        wait_for_completion=True,
    )

    deploy_model = PythonOperator(
        task_id="deploy_backend",
        python_callable=force_service_update,
    )

    train_model >> deploy_model
