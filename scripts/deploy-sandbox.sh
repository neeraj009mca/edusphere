#!/usr/bin/env bash
# Only execute from an approved, OIDC-authenticated sandbox environment.
set -Eeuo pipefail
for v in AWS_REGION ECR_REPOSITORY ECS_CLUSTER ECS_SERVICE API_TASK_FAMILY MIGRATION_TASK_FAMILY ECS_NETWORK_JSON SANDBOX_DESIRED_COUNT WEB_BUCKET WEB_DISTRIBUTION_ID VITE_API_URL GITHUB_REF GITHUB_SHA GITHUB_RUN_ID GITHUB_RUN_ATTEMPT; do
  test -n "${!v:-}" || { echo "Missing required variable: $v" >&2; exit 1; }
done
test "$GITHUB_REF" = refs/heads/develop
[[ "$SANDBOX_DESIRED_COUNT" =~ ^[1-9]$|^10$ ]]
[[ "$VITE_API_URL" =~ ^https://[A-Za-z0-9.-]+$ ]]
test -f apps/web/dist/index.html
# Validate network shape; never launch a public-IP task.
jq -e '.awsvpcConfiguration | (.assignPublicIp == "DISABLED") and (.subnets|length >= 2) and (.securityGroups|length >= 1)' <<<"$ECS_NETWORK_JSON" >/dev/null
account=$(aws sts get-caller-identity --query Account --output text)
registry="$account.dkr.ecr.$AWS_REGION.amazonaws.com"
[[ "$ECR_REPOSITORY" == "$registry/"* ]]
repository="${ECR_REPOSITORY#*/}"
tag="$GITHUB_SHA-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$registry"
docker build -t "$ECR_REPOSITORY:$tag" backend
docker push "$ECR_REPOSITORY:$tag"
digest=$(aws ecr describe-images --repository-name "$repository" --image-ids "imageTag=$tag" --query 'imageDetails[0].imageDigest' --output text)
[[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]]
image="$ECR_REPOSITORY@$digest"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
register() {
  local family="$1" container="$2"
  aws ecs describe-task-definition --task-definition "$family" --query taskDefinition --output json >"$work/original.json"
  jq -e --arg family "$family" --arg container "$container" '.family == $family and ([.containerDefinitions[] | select(.name == $container)] | length == 1)' "$work/original.json" >/dev/null
  jq --arg container "$container" --arg image "$image" '
    with_entries(select(.key | IN("family","taskRoleArn","executionRoleArn","networkMode","containerDefinitions","volumes","placementConstraints","requiresCompatibilities","cpu","memory","pidMode","ipcMode","proxyConfiguration","inferenceAccelerators","ephemeralStorage","runtimePlatform","enableFaultInjection")))
    | .containerDefinitions |= map(if .name == $container then .image = $image else . end)
  ' "$work/original.json" >"$work/register.json"
  aws ecs register-task-definition --cli-input-json "file://$work/register.json" --query 'taskDefinition.taskDefinitionArn' --output text
}
migration=$(register "$MIGRATION_TASK_FAMILY" migration)
api=$(register "$API_TASK_FAMILY" api)
# Migrations are additive and must be reviewed for backward compatibility.
aws ecs run-task --cluster "$ECS_CLUSTER" --task-definition "$migration" --launch-type FARGATE --network-configuration "$ECS_NETWORK_JSON" --count 1 >"$work/task.json"
jq -e '(.failures|length)==0 and (.tasks|length)==1' "$work/task.json" >/dev/null
task=$(jq -r '.tasks[0].taskArn' "$work/task.json")
aws ecs wait tasks-stopped --cluster "$ECS_CLUSTER" --tasks "$task"
aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$task" >"$work/stopped.json"
jq -e '(.failures|length)==0 and ([.tasks[0].containers[] | select(.name=="migration" and .exitCode==0)]|length)==1' "$work/stopped.json" >/dev/null
aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SERVICE" --task-definition "$api" --desired-count "$SANDBOX_DESIRED_COUNT" >/dev/null
aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE"
aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE" >"$work/service.json"
jq -e --arg api "$api" --argjson desired "$SANDBOX_DESIRED_COUNT" '
  (.failures|length)==0 and .services[0].taskDefinition==$api
  and .services[0].runningCount >= $desired
  and ([.services[0].deployments[] | select(.status=="PRIMARY" and .rolloutState=="COMPLETED" and .taskDefinition==$api)]|length)==1
' "$work/service.json" >/dev/null
curl --fail --silent --show-error --retry 5 "$VITE_API_URL/actuator/health" | jq -e '.status=="UP"' >/dev/null
# Preserve existing hashed assets so old browser sessions remain valid.
aws s3 sync apps/web/dist/ "s3://$WEB_BUCKET/" --exclude index.html --only-show-errors
aws s3 cp apps/web/dist/index.html "s3://$WEB_BUCKET/index.html" --content-type text/html --cache-control no-store --only-show-errors
aws cloudfront create-invalidation --distribution-id "$WEB_DISTRIBUTION_ID" --paths '/*' >/dev/null
printf 'Sandbox API revision %s and web assets published. Complete sandbox acceptance before production.\n' "$api"
