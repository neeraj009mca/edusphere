package com.edusphere.tenancy;
import com.edusphere.domain.Rules;
import java.util.*;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@Service
public class TenantService {
 private final JdbcTemplate db; private final TransactionTemplate tx; private final String operator;
 public TenantService(JdbcTemplate db,TransactionTemplate tx,@Value("${edusphere.platform-subject}") String operator){this.db=db;this.tx=tx;this.operator=operator;}
 public List<Map<String,Object>> memberships(String subject){return db.queryForList("select t.id,t.name,t.status,m.role from tenants t join memberships m on t.id=m.tenant_id where m.subject=? and m.active order by t.name",subject);}
 public <T> T inTenant(UUID tenant,String subject,boolean admin,Supplier<T> action){return tx.execute(status->{
  // Reject obvious unauthorized requests without taking another tenant's write lock.
  // The preflight is not authoritative: repeat the check after locking the tenant
  // and membership, so concurrent revocation, role changes and suspension win.
  final String membershipSql="select m.role,t.status from memberships m join tenants t on t.id=m.tenant_id where m.tenant_id=? and m.subject=? and m.active";
  requireMembership(db.queryForList(membershipSql,tenant,subject),admin);
  db.queryForList("select id from tenants where id=? for update",tenant);
  requireMembership(db.queryForList(membershipSql+" for share of m",tenant,subject),admin);
  db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());
  return action.get();
 });}
 private static void requireMembership(List<Map<String,Object>> rows,boolean admin){
  if(rows.size()!=1||!Rules.active((String)rows.getFirst().get("status")))throw denied();
  if(admin&&!Rules.canAdmin((String)rows.getFirst().get("role")))throw denied();
 }
 public String role(UUID tenant,String subject){return db.queryForObject("select role from memberships where tenant_id=? and subject=? and active",String.class,tenant,subject);}
 public void audit(UUID tenant,String subject,String action,UUID target){db.update("insert into audit_events(tenant_id,actor,action,target_id) values(?,?,?,?)",tenant,subject,action,target);}
 public boolean isOperator(String subject){return !"disabled".equals(operator)&&operator.equals(subject);}
 public void operator(String subject){if(!isOperator(subject))throw denied();}
 public Map<String,Object> provision(String subject,String name,String slug,String adminSubject){operator(subject);name=Rules.text(name,150);slug=Rules.text(slug,63);adminSubject=Rules.text(adminSubject,255);if(!slug.matches("[a-z0-9]+(?:-[a-z0-9]+)*"))throw new IllegalArgumentException("Invalid slug");
  final String n=name,s=slug,a=adminSubject;
  return tx.execute(st->{UUID id=UUID.randomUUID();db.update("insert into tenants(id,name,slug,status,student_limit) values(?,?,?,'TRIAL',200)",id,n,s);db.update("insert into memberships(tenant_id,subject,role) values(?,?,'ADMIN')",id,a);db.queryForObject("select set_config('edu.tenant',?,true)",String.class,id.toString());audit(id,subject,"TENANT_CREATED",id);return Map.of("id",id,"name",n,"slug",s);});
 }
 public Map<String,Object> changeStatus(String subject,UUID tenant,String status){operator(subject);if(!Set.of("ACTIVE","TRIAL","SUSPENDED").contains(status==null?"":status))throw new IllegalArgumentException("Invalid status");return tx.execute(st->{db.queryForList("select id from tenants where id=? for update",tenant);db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());if(!"SUSPENDED".equals(status)&&db.queryForObject("select count(*) from closure_requests where approved_at is not null",Long.class)>0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Approved closure prevents reactivation");if(db.update("update tenants set status=? where id=?",status,tenant)!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Tenant not found");db.queryForObject("select set_config('edu.tenant',?,true)",String.class,tenant.toString());audit(tenant,subject,"TENANT_STATUS_"+status,tenant);return Map.of("id",tenant,"status",status);});}
 public static ResponseStatusException denied(){return new ResponseStatusException(HttpStatus.FORBIDDEN,"Access denied");}
}
