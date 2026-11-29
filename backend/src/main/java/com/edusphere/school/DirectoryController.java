package com.edusphere.school;

import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;

@RestController
@RequestMapping("/api/v1/t/{tenant}/directory")
public class DirectoryController {
 private final JdbcTemplate db;
 private final TenantService scope;
 public DirectoryController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 @GetMapping("/capabilities") public ResponseEntity<?> capabilities(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  return scope.inTenant(tenant,jwt.getSubject(),false,()->{
   String role=scope.role(tenant,jwt.getSubject());
   List<String> resources=new ArrayList<>();
   if("ADMIN".equals(role)){resources.add("students");resources.add("staff");}
   else if("TEACHER".equals(role)){
    var permissions=db.queryForList("select distinct r.permission from school_access_grants g join school_access_roles r on r.tenant_id=g.tenant_id and r.id=g.role_id where g.subject=? and g.revoked_at is null and r.active",String.class,jwt.getSubject());
    if(permissions.contains("STUDENT_DIRECTORY_READ"))resources.add("students");
    if(permissions.contains("STAFF_DIRECTORY_READ"))resources.add("staff");
   }
   return ResponseEntity.ok().header("Cache-Control","no-store").body(resources);
  });
 }
 @GetMapping("/{resource}") public ResponseEntity<?> search(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String resource,
  @RequestParam(defaultValue="") String q,@RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset){
  return scope.inTenant(tenant,jwt.getSubject(),false,()->{
   if(limit<1||limit>100||offset<0||offset>10000||q.length()>100)throw new IllegalArgumentException("Invalid pagination or query");
   boolean admin="ADMIN".equals(scope.role(tenant,jwt.getSubject()));
   String permission=switch(resource){case "students" -> "STUDENT_DIRECTORY_READ";case "staff" -> "STAFF_DIRECTORY_READ";default -> throw new IllegalArgumentException("Unsupported directory");};
   if(!admin&&!"TEACHER".equals(scope.role(tenant,jwt.getSubject())))throw TenantService.denied();
   if(!admin&&db.queryForObject("select count(*) from school_access_grants g join school_access_roles r on r.id=g.role_id and r.tenant_id=g.tenant_id where g.subject=? and g.revoked_at is null and r.active and r.permission=?",Long.class,jwt.getSubject(),permission)==0)throw TenantService.denied();
   String sql=switch(resource){
    case "students" -> "select id,school_id,class_id,admission_no,name,active from students where (position(lower(?) in lower(name))>0 or position(lower(?) in lower(admission_no))>0) and (? or school_id in (select g.school_id from school_access_grants g join school_access_roles r on r.id=g.role_id and r.tenant_id=g.tenant_id where g.subject=? and g.revoked_at is null and r.active and r.permission=?)) order by name,id limit ? offset ?";
    case "staff" -> "select id,school_id,name,employee_no from staff where (position(lower(?) in lower(name))>0 or position(lower(?) in lower(employee_no))>0) and (? or school_id in (select g.school_id from school_access_grants g join school_access_roles r on r.id=g.role_id and r.tenant_id=g.tenant_id where g.subject=? and g.revoked_at is null and r.active and r.permission=?)) order by name,id limit ? offset ?";
    default -> throw new IllegalArgumentException("Unsupported directory");
   };
   List<Map<String,Object>> rows=db.queryForList(sql,q.strip(),q.strip(),admin,jwt.getSubject(),permission,limit+1,offset);
   boolean more=rows.size()>limit;
   Map<String,Object> result=new LinkedHashMap<>();
   result.put("rows",more?rows.subList(0,limit):rows);
   result.put("nextOffset",more&&offset+limit<=10000?offset+limit:null);
   result.put("limit",limit);result.put("offset",offset);
   return ResponseEntity.ok().header("Cache-Control","no-store").body(result);
  });
 }
}
