package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@RestController
@RequestMapping("/api/v1")
public class PlanController {
 private final JdbcTemplate db; private final TenantService scope;private final TransactionTemplate tx;
 public PlanController(JdbcTemplate db,TenantService scope,TransactionTemplate tx){this.db=db;this.scope=scope;this.tx=tx;}
 @GetMapping("/platform/plan-versions") public Object plans(@AuthenticationPrincipal Jwt jwt){scope.operator(jwt.getSubject());return db.queryForList("select id,code,version,name,monthly_minor,student_limit from subscription_plan_versions order by code,version desc limit 200");}
 @PostMapping("/platform/plan-versions") public Object publish(@AuthenticationPrincipal Jwt jwt,@RequestBody Map<String,String>b){scope.operator(jwt.getSubject());String code=Rules.text(b.get("code"),40);if(!code.matches("[A-Z][A-Z0-9_-]*"))throw new IllegalArgumentException();int version=Integer.parseInt(Rules.text(b.get("version"),10));int limit=Integer.parseInt(Rules.text(b.get("studentLimit"),7));long price=Rules.amount(Long.parseLong(Rules.text(b.get("monthlyMinor"),15)));if(version<=0||limit<1||limit>1000000)throw new IllegalArgumentException();UUID key=UUID.randomUUID();db.update("insert into subscription_plan_versions(id,code,version,name,monthly_minor,student_limit) values(?,?,?,?,?,?)",key,code,version,Rules.text(b.get("name"),100),price,limit);return Map.of("id",key);}
 @PostMapping("/platform/tenants/{tenant}/plan-assignments") public Object assign(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@RequestBody Map<String,String>b){String actor=jwt.getSubject();scope.operator(actor);return tx.execute(st->{
  if(db.queryForList("select id from tenants where id=? for update",tenant).isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Tenant not found");
  db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());UUID plan=Rules.uuid(b.get("planId"));String reference=Rules.text(b.get("reference"),80);
  var previous=db.queryForList("select id,plan_id from tenant_plan_assignments where reference=?",reference);
  if(!previous.isEmpty()){var p=previous.getFirst();if(plan.equals(p.get("plan_id")))return Map.of("id",p.get("id"),"replayed",true);throw new ResponseStatusException(HttpStatus.CONFLICT,"Assignment reference already used");}
  var plans=db.queryForList("select student_limit from subscription_plan_versions where id=?",plan);if(plans.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Plan not found");int limit=((Number)plans.getFirst().get("student_limit")).intValue();
  if(db.queryForObject("select count(*) from students where active",Long.class)>limit)throw new ResponseStatusException(HttpStatus.CONFLICT,"Plan limit below current enrollment");
  UUID key=UUID.randomUUID();db.update("insert into tenant_plan_assignments(tenant_id,id,plan_id,actor,reference) values(?,?,?,?,?)",tenant,key,plan,actor,reference);db.update("update tenants set student_limit=? where id=?",limit,tenant);scope.audit(tenant,actor,"PLAN_ASSIGNED_MANUALLY",key);return Map.of("id",key);
 });}
 @GetMapping("/t/{tenant}/subscription/assignments") public Object history(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){return scope.inTenant(tenant,jwt.getSubject(),true,()->db.queryForList("select a.id,a.reference,p.code,p.version,p.name,p.monthly_minor,p.student_limit,a.assigned_at from tenant_plan_assignments a join subscription_plan_versions p on p.id=a.plan_id order by a.assigned_at desc,a.id limit 200"));}
}
