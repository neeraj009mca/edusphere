package com.edusphere.school;

import com.edusphere.domain.AuditQuery;
import com.edusphere.tenancy.TenantService;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/t/{tenant}/audit-search")
public class AuditSearchController {
 private final JdbcTemplate db;
 private final TenantService scope;
 public AuditSearchController(JdbcTemplate db, TenantService scope) { this.db=db; this.scope=scope; }

 @GetMapping public ResponseEntity<?> search(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID tenant,
   @RequestParam(defaultValue="") String actor, @RequestParam(defaultValue="") String action,
   @RequestParam(required=false) UUID target, @RequestParam(required=false) LocalDate from,
   @RequestParam(required=false) LocalDate to, @RequestParam(defaultValue="25") int limit,
   @RequestParam(required=false) String before, @RequestParam(required=false) String through) {
  return scope.inTenant(tenant, jwt.getSubject(), true, () -> {
   var query=new AuditQuery(actor,action,target,from,to,limit,AuditQuery.cursor(before),AuditQuery.cursor(through));
   long boundary=query.through()==null
     ? db.queryForObject("select coalesce(max(id),0) from audit_events where tenant_id=?",Long.class,tenant)
     : query.through();
   var statement=query.statement(tenant,boundary);
   var rows=db.queryForList(statement.sql(),statement.arguments().toArray());
   boolean more=rows.size()>limit;
   var visible=more?rows.subList(0,limit):rows;
   var result=new LinkedHashMap<String,Object>();
   result.put("rows",visible);
   result.put("through",Long.toString(boundary));
   result.put("nextBefore",more?visible.getLast().get("id"):null);
   result.put("limit",limit);
   return ResponseEntity.ok().header("Cache-Control","no-store").body(result);
  });
 }
}
