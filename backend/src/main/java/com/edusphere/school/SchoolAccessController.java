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

@RestController
@RequestMapping("/api/v1/t/{tenant}/school-access")
public class SchoolAccessController {
 private final JdbcTemplate db;private final TenantService scope;
 public SchoolAccessController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static void exact(Map<String,String> body,String...fields){if(body==null||!body.keySet().equals(Set.of(fields)))throw new IllegalArgumentException("Invalid fields");}
 private void exists(String sql,Object...args){if(db.queryForObject(sql,Long.class,args)!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");}
 private Map<String,Object> done(UUID tenant,String actor,String event,UUID id){scope.audit(tenant,actor,event,id);return Map.of("id",id);}
 @GetMapping("/roles") public ResponseEntity<?> roles(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestParam(defaultValue="200") int limit,@RequestParam(defaultValue="0") int offset){if(limit<1||limit>200||offset<0||offset>100000)throw new IllegalArgumentException("Invalid pagination");return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,name,permission,active from school_access_roles order by name,id limit ? offset ?",limit,offset)));}
 @PostMapping("/roles") public Object create(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String> body){return scope.inTenant(tenant,j.getSubject(),true,()->{
  exact(body,"name","permission");String permission=Rules.text(body.get("permission"),40);if(!Set.of("STUDENT_DIRECTORY_READ","STAFF_DIRECTORY_READ").contains(permission))throw new IllegalArgumentException("Unsupported permission");
  UUID id=UUID.randomUUID();db.update("insert into school_access_roles(tenant_id,id,name,permission,created_by) values(?,?,?,?,?)",tenant,id,Rules.text(body.get("name"),80),permission,j.getSubject());return done(tenant,j.getSubject(),"SCHOOL_ACCESS_ROLE_CREATED",id);
 });}
 @PostMapping("/roles/{id}/disable") public Object disable(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){return scope.inTenant(tenant,j.getSubject(),true,()->{
  exists("select count(*) from school_access_roles where id=?",id);
  if(db.update("update school_access_roles set active=false where id=? and active",id)!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Role already disabled");
  return done(tenant,j.getSubject(),"SCHOOL_ACCESS_ROLE_DISABLED",id);
 });}
 @GetMapping("/grants") public ResponseEntity<?> grants(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestParam(defaultValue="200") int limit,@RequestParam(defaultValue="0") int offset){if(limit<1||limit>200||offset<0||offset>100000)throw new IllegalArgumentException("Invalid pagination");return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList("select id,role_id,school_id,subject,created_at,revoked_at from school_access_grants order by created_at desc,id limit ? offset ?",limit,offset)));}
 @PostMapping("/grants") public Object grant(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String> body){return scope.inTenant(tenant,j.getSubject(),true,()->{
  exact(body,"roleId","schoolId","subject");UUID role=Rules.uuid(body.get("roleId")),school=Rules.uuid(body.get("schoolId"));String subject=Rules.text(body.get("subject"),255);
  exists("select count(*) from school_access_roles where id=? and active",role);exists("select count(*) from schools where id=?",school);
  exists("select count(*) from memberships where tenant_id=? and subject=? and active and role='TEACHER'",tenant,subject);
  UUID id=UUID.randomUUID();db.update("insert into school_access_grants(tenant_id,id,role_id,school_id,subject,created_by) values(?,?,?,?,?,?)",tenant,id,role,school,subject,j.getSubject());return done(tenant,j.getSubject(),"SCHOOL_ACCESS_GRANTED",id);
 });}
 @PostMapping("/grants/{id}/revoke") public Object revoke(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){return scope.inTenant(tenant,j.getSubject(),true,()->{
  exists("select count(*) from school_access_grants where id=?",id);
  if(db.update("update school_access_grants set revoked_at=now(),revoked_by=? where id=? and revoked_at is null",j.getSubject(),id)!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Grant already revoked");
  return done(tenant,j.getSubject(),"SCHOOL_ACCESS_REVOKED",id);
 });}
}
