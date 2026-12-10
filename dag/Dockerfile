FROM apache/airflow:2.9.1

USER airflow

COPY requirements.txt /opt/airflow/requirements.txt
RUN pip install --no-cache-dir -r /opt/airflow/requirements.txt

COPY --chown=airflow:root dags/ /opt/airflow/dags/
COPY --chown=airflow:root start-airflow.sh /opt/airflow/start-airflow.sh
RUN chmod +x /opt/airflow/start-airflow.sh

ENV AIRFLOW__CORE__EXECUTOR=SequentialExecutor \
    AIRFLOW__CORE__LOAD_EXAMPLES=False \
    AIRFLOW__CORE__DAGS_ARE_PAUSED_AT_CREATION=False \
    AIRFLOW__WEBSERVER__WORKERS=2 \
    AIRFLOW__WEBSERVER__EXPOSE_CONFIG=False \
    AIRFLOW_ADMIN_USER=admin \
    AIRFLOW_ADMIN_PASS=admin

EXPOSE 8080

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["/opt/airflow/start-airflow.sh"]
