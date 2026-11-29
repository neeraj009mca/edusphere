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
 private List<String> permissions(String subject){return db.queryForList("select r.permission from school_access_grants g join school_access_roles r on r.tenant_id=g.tenant_id and r.id=g.role_id where g.subject=? and g.revoked_at is null and r.active union select r.permission from branch_access_grants g join school_access_roles r on r.tenant_id=g.tenant_id and r.id=g.role_id where g.subject=? and g.revoked_at is null and r.active",String.class,subject,subject);}
 @GetMapping("/capabilities") public ResponseEntity<?> capabilities(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){
  return scope.inTenant(tenant,jwt.getSubject(),false,()->{
   String role=scope.role(tenant,jwt.getSubject());
   List<String> resources=new ArrayList<>();
   if("ADMIN".equals(role)){resources.add("students");resources.add("staff");}
   else if("TEACHER".equals(role)){
    var permissions=permissions(jwt.getSubject());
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
   if(!admin&&!permissions(jwt.getSubject()).contains(permission))throw TenantService.denied();
   String sql=switch(resource){
    case "students" -> "select id,school_id,class_id,admission_no,name,active from students where (position(lower(?) in lower(name))>0 or position(lower(?) in lower(admission_no))>0) and (? or school_id in (select g.school_id from school_access_grants g join school_access_roles r on r.id=g.role_id and r.tenant_id=g.tenant_id where g.subject=? and g.revoked_at is null and r.active and r.permission=?) or exists(select 1 from class_branch_assignments ba join branch_access_grants bg on bg.tenant_id=ba.tenant_id and bg.branch_id=ba.branch_id join school_access_roles br on br.tenant_id=bg.tenant_id and br.id=bg.role_id where ba.tenant_id=students.tenant_id and ba.class_id=students.class_id and bg.subject=? and bg.revoked_at is null and br.active and br.permission=?)) order by name,id limit ? offset ?";
    case "staff" -> "select id,school_id,name,employee_no from staff where (position(lower(?) in lower(name))>0 or position(lower(?) in lower(employee_no))>0) and (? or school_id in (select g.school_id from school_access_grants g join school_access_roles r on r.id=g.role_id and r.tenant_id=g.tenant_id where g.subject=? and g.revoked_at is null and r.active and r.permission=?) or exists(select 1 from staff_branch_assignments ba join branch_access_grants bg on bg.tenant_id=ba.tenant_id and bg.branch_id=ba.branch_id join school_access_roles br on br.tenant_id=bg.tenant_id and br.id=bg.role_id where ba.tenant_id=staff.tenant_id and ba.staff_id=staff.id and bg.subject=? and bg.revoked_at is null and br.active and br.permission=?)) order by name,id limit ? offset ?";
    default -> throw new IllegalArgumentException("Unsupported directory");
   };
   List<Map<String,Object>> rows=db.queryForList(sql,q.strip(),q.strip(),admin,jwt.getSubject(),permission,jwt.getSubject(),permission,limit+1,offset);
   boolean more=rows.size()>limit;
   Map<String,Object> result=new LinkedHashMap<>();
   result.put("rows",more?rows.subList(0,limit):rows);
   result.put("nextOffset",more&&offset+limit<=10000?offset+limit:null);
   result.put("limit",limit);result.put("offset",offset);
   return ResponseEntity.ok().header("Cache-Control","no-store").body(result);
  });
 }
}
