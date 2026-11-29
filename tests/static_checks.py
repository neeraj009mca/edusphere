from pathlib import Path
import json,re,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
for path in root.rglob('*.json'):
 if not any(x in path.parts for x in ('node_modules','dist','target','.expo')):json.loads(path.read_text())
ET.parse(root/'backend/pom.xml')
sql='\n'.join(p.read_text() for p in sorted((root/'backend/src/main/resources/db/migration').glob('V*.sql')))
protected=set(re.findall(r'CREATE TABLE (\w+)\(',sql))-{'tenants','memberships','subscription_plan_versions'}
policy=set(re.findall(r'CREATE POLICY tenant_guard ON (\w+)',sql))
assert protected==policy,(protected,policy)
for table in protected:
 assert f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;' in sql
 assert f'ALTER TABLE {table} FORCE ROW LEVEL SECURITY;' in sql
 predicate="tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid"
 assert f'CREATE POLICY tenant_guard ON {table} USING ({predicate}) WITH CHECK ({predicate});' in sql
assert 'CREATE UNIQUE INDEX one_open_loan_per_copy' in sql
assert 'REVOKE UPDATE ON inventory_movements' in sql
assert 'REVOKE UPDATE ON audit_events,payments' in sql
assert 'NOBYPASSRLS' in (root/'infra/local/init.sql').read_text()
service=(root/'backend/src/main/java/com/edusphere/tenancy/TenantService.java').read_text()
assert "set_config('edu.tenant',?,true)" in service and 'tx.execute' in service
assert 'where m.tenant_id=? and m.subject=? and m.active' in service
assert 'for update' in service
controller=(root/'backend/src/main/java/com/edusphere/school/SchoolController.java').read_text()
for bad in ['String.format("select','+b.get(','+resource+']:
 assert bad not in controller,bad
assert 'and e.published' in controller
assert 'a.subject=?' in controller
print(f'Static checks passed: JSON/XML parse, {len(protected)} RLS table declarations, restricted role, transaction scope, parameterized resource whitelist and portal predicates (not runtime proof)')
assert 'edusphere-api-0.6.0.jar' in (root/'backend/Dockerfile').read_text()
assert 'year_lock_daily_attendance' in sql and 'year_lock_submissions' in sql
assert 'one_open_fee_checkout' in sql
assert 'one_pending_closure' in sql
print('Release control declarations and Docker artifact naming checked (static only)')
# Cloud foundation: structural checks, not a substitute for Terraform provider validation.
cloud=json.loads((root/'infra/aws-foundation/main.tf.json').read_text())['resource']
assert not cloud['aws_db_instance']['main']['publicly_accessible']
assert cloud['aws_db_instance']['main']['manage_master_user_password']
assert cloud['aws_db_instance']['main']['deletion_protection']
assert all(v is True for k,v in cloud['aws_s3_bucket_public_access_block']['documents'].items() if k!='bucket')
assert cloud['aws_cognito_user_pool']['main']['mfa_configuration']=='ON'
assert all(not v['generate_secret'] and v['allowed_oauth_flows']==['code'] for v in cloud['aws_cognito_user_pool_client'].values())
print('AWS foundation JSON parsed; 6 static safety assertions passed (not Terraform validation)')

runtime=json.loads((root/'infra/aws-foundation/runtime.tf.json').read_text())
assert runtime['variable']['runtime_enabled']['default'] is False
assert runtime['variable']['runtime_desired_count']['default']==0
rr=runtime['resource']
assert rr['aws_ecs_service']['api']['network_configuration']['assign_public_ip'] is False
assert rr['aws_lb_listener']['https']['protocol']=='HTTPS'
assert rr['aws_ecs_service']['api']['deployment_circuit_breaker']['rollback']
assert 'migration_db_secret_arn' not in rr['aws_iam_role_policy']['execution_secrets']['policy']
assert 'app_db_secret_arn' not in rr['aws_iam_role_policy']['migration_secret']['policy']
assert all(v is True for k,v in rr['aws_s3_bucket_public_access_block']['web'].items() if k not in ('bucket','count'))
assert 'environment:sandbox' in rr['aws_iam_role']['github_sandbox']['assume_role_policy']
assert 'kms:ViaService' in rr['aws_iam_role_policy']['application']['policy']
assert 'sslmode=verify-full' in str(runtime['locals'])
print('AWS runtime JSON parsed; 11 structural isolation/release assertions passed (not Terraform plan or deployment)')

export_source=(root/'backend/src/main/java/com/edusphere/school/ExportController.java').read_text()
export_tables=set(re.findall(r'new Dataset\("(\w+)"',export_source))
all_tables=set(re.findall(r'CREATE TABLE (\w+)\(',sql))
assert export_tables==all_tables,(all_tables-export_tables,export_tables-all_tables)
print(f'Export allowlist covers {len(export_tables)} logical tables; content/secret exclusions require review on schema changes')
