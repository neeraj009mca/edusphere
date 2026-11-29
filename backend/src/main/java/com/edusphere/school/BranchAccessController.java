package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController @RequestMapping("/api/v1/t/{tenant}/branch-access")
public class BranchAccessController {
 private final JdbcTemplate db;private final TenantService scope;
 public BranchAccessController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static void exact(Map<String,String>b,String...fields){if(b==null||!b.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Unexpected fields");}
 private Map<String,Object> done(UUID tenant,String actor,String action,UUID id){scope.audit(tenant,actor,action,id);return Map.of("id",id);}
 private record Target(String source,String assignments,String column){}
 private static Target target(String resource){return switch(resource){case "classes"->new Target("classes","class_branch_assignments","class_id");case "staff"->new Target("staff","staff_branch_assignments","staff_id");default->throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");};}
 @GetMapping("/{resource}") public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable String resource,@RequestParam(defaultValue="0") int offset){
  if(offset<0||offset>100000)throw new IllegalArgumentException("Invalid offset");
  return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList(switch(resource){
   case "classes"->"select id,school_id,class_id,branch_id,actor,updated_at from class_branch_assignments order by id limit 100 offset ?";
   case "staff"->"select id,school_id,staff_id,branch_id,actor,updated_at from staff_branch_assignments order by id limit 100 offset ?";
   case "grants"->"select id,role_id,school_id,branch_id,subject,created_by,created_at,revoked_at,revoked_by from branch_access_grants order by id limit 100 offset ?";
   default->throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");
  },offset)));
 }
 @PutMapping("/{resource}/{id}") public Object assign(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable String resource,@PathVariable UUID id,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"branchId");Target t=target(resource);UUID branch=Rules.uuid(b.get("branchId"));
   UUID school=(UUID)one("select school_id from "+t.source()+" where id=?",id).get("school_id");
   one("select id from branches where id=? and school_id=?",branch,school);
   UUID key=db.queryForObject("insert into "+t.assignments()+"(tenant_id,id,school_id,"+t.column()+",branch_id,actor) values(?,?,?,?,?,?) on conflict(tenant_id,"+t.column()+") do update set branch_id=excluded.branch_id,actor=excluded.actor,updated_at=now() returning id",UUID.class,tenant,UUID.randomUUID(),school,id,branch,j.getSubject());
   return done(tenant,j.getSubject(),"BRANCH_ASSIGNMENT_CHANGED",key);
  });
 }
 @PostMapping("/{resource}/{id}/clear") public Object clear(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable String resource,@PathVariable UUID id){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   Target t=target(resource);var row=one("select id,branch_id from "+t.assignments()+" where "+t.column()+"=?",id);
   if(row.get("branch_id")==null)throw new ResponseStatusException(HttpStatus.CONFLICT,"No active branch assignment");
   UUID key=(UUID)row.get("id");db.update("update "+t.assignments()+" set branch_id=null,actor=?,updated_at=now() where id=?",j.getSubject(),key);
   return done(tenant,j.getSubject(),"BRANCH_ASSIGNMENT_CLEARED",key);
  });
 }
 @PostMapping("/grants") public Object grant(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"roleId","branchId","subject");UUID role=Rules.uuid(b.get("roleId")),branch=Rules.uuid(b.get("branchId"));String subject=Rules.text(b.get("subject"),255);
   one("select id from school_access_roles where id=? and active",role);
   UUID school=(UUID)one("select school_id from branches where id=?",branch).get("school_id");
   one("select subject from memberships where tenant_id=? and subject=? and active and role='TEACHER'",tenant,subject);
   UUID key=UUID.randomUUID();db.update("insert into branch_access_grants(tenant_id,id,role_id,school_id,branch_id,subject,created_by) values(?,?,?,?,?,?,?)",tenant,key,role,school,branch,subject,j.getSubject());
   return done(tenant,j.getSubject(),"BRANCH_ACCESS_GRANTED",key);
  });
 }
 @PostMapping("/grants/{id}/revoke") public Object revoke(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   one("select id from branch_access_grants where id=?",id);
   if(db.update("update branch_access_grants set revoked_at=now(),revoked_by=? where id=? and revoked_at is null",j.getSubject(),id)!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Grant already revoked");
   return done(tenant,j.getSubject(),"BRANCH_ACCESS_REVOKED",id);
  });
 }
}
