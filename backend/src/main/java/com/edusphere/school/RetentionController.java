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
@RequestMapping("/api/v1/t/{tenant}/retention-holds")
public class RetentionController {
 private final JdbcTemplate db;
 private final TenantService scope;
 public RetentionController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static String reason(Map<String,Object> body){
  if(body==null||body.size()!=1||!(body.get("reason") instanceof String value))throw new IllegalArgumentException("Reason required");
  return Rules.text(value,500);
 }
 @GetMapping public Object list(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store")
    .body(db.queryForList("select id,reason,created_by,created_at,released_by,release_reason,released_at from retention_holds order by (released_at is null) desc,created_at desc,id limit 200")));
 }
 @PostMapping public Object create(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@RequestBody Map<String,Object> body){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->{
   String why=reason(body);UUID id=UUID.randomUUID();
   db.update("insert into retention_holds(tenant_id,id,reason,created_by) values(?,?,?,?)",tenant,id,why,jwt.getSubject());
   scope.audit(tenant,jwt.getSubject(),"RETENTION_HOLD_CREATED",id);
   return Map.of("id",id);
  });
 }
 @PostMapping("/{id}/release") public Object release(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Map<String,Object> body){
  return scope.inTenant(tenant,jwt.getSubject(),true,()->{
   String why=reason(body);
   if(db.update("update retention_holds set released_at=now(),released_by=?,release_reason=? where id=? and released_at is null",jwt.getSubject(),why,id)!=1){
    if(db.queryForObject("select count(*) from retention_holds where id=?",Long.class,id)==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Hold not found");
    throw new ResponseStatusException(HttpStatus.CONFLICT,"Hold already released");
   }
   scope.audit(tenant,jwt.getSubject(),"RETENTION_HOLD_RELEASED",id);
   return Map.of("id",id,"released",true);
  });
 }
}
