#!/usr/bin/env bash
# VisioScribe AWS ECS Fargate Bootstrap Script (designed for AWS CloudShell in ap-southeast-2)
# Creates ECR repos, CloudWatch log groups, ECS cluster with Service Connect,
# and registers all 5 Fargate task definitions.

set -euo pipefail

export AWS_REGION="${AWS_REGION:-ap-southeast-2}"
export CLUSTER_NAME="${CLUSTER_NAME:-visioscribe-cluster}"
export NAMESPACE="${NAMESPACE:-visioscribe.local}"
export AWS_ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
export EFS_ID="${EFS_ID:-fs-REPLACE_WITH_YOUR_EFS_ID}"

echo "Bootstrapping VisioScribe ECS Fargate in ${AWS_REGION} (Account: ${AWS_ACCOUNT_ID})..."

# 1. Create ECR repositories
for repo in visioscribe/frontend visioscribe/backend visioscribe/model visioscribe/trainer; do
  aws ecr describe-repositories --repository-names "$repo" --region "$AWS_REGION" >/dev/null 2>&1 || \
    aws ecr create-repository --repository-name "$repo" --region "$AWS_REGION" >/dev/null
  echo "  [OK] ECR repo: $repo"
done

# 2. Create CloudWatch Log Groups (14-day retention)
for lg in frontend backend model redis trainer; do
  group="/ecs/visioscribe/$lg"
  aws logs create-log-group --log-group-name "$group" --region "$AWS_REGION" 2>/dev/null || true
  aws logs put-retention-policy --log-group-name "$group" --retention-in-days 14 --region "$AWS_REGION"
  echo "  [OK] Log group: $group"
done

# 3. Create ECS Cluster with Service Connect namespace
aws ecs create-cluster \
  --cluster-name "$CLUSTER_NAME" \
  --service-connect-defaults "namespace=${NAMESPACE}" \
  --region "$AWS_REGION" >/dev/null
echo "  [OK] ECS Cluster: $CLUSTER_NAME (namespace: $NAMESPACE)"

# 4. Register all 5 Fargate Task Definitions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
for def in task-frontend.json task-backend.json task-model.json task-redis.json task-trainer.json; do
  rendered="$(mktemp)"
  sed -e "s|\${AWS_ACCOUNT_ID}|${AWS_ACCOUNT_ID}|g" \
      -e "s|\${EFS_ID}|${EFS_ID}|g" \
      "${SCRIPT_DIR}/${def}" > "$rendered"
  aws ecs register-task-definition --cli-input-json "file://${rendered}" --region "$AWS_REGION" >/dev/null
  rm -f "$rendered"
  echo "  [OK] Registered task definition: $def"
done

echo ""
echo "Bootstrap complete! Next steps:"
echo "  1. Create Secrets Manager secret 'visioscribe/prod' with your production env JSON."
echo "  2. Create ECS Services (frontend, backend, visioscribe-model-service-1, redis) behind your ALB."
echo "  3. Add AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (or AWS_ROLE_TO_ASSUME) + DEPLOY_TARGET=ecs in GitHub Repo Settings."
