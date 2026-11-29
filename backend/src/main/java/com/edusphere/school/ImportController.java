package com.edusphere.school;
import com.edusphere.domain.*;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@RestController
@RequestMapping("/api/v1/t/{tenant}/imports")
public class ImportController {
 private final JdbcTemplate db; private final TenantService scope;
 public ImportController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 @GetMapping public Object batches(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){return scope.inTenant(tenant,jwt.getSubject(),true,()->db.queryForList("select id,reference,kind,row_count,created_at from import_batches order by created_at desc,id limit 200"));}
 @PostMapping("/{action}") public Object run(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable String action,@RequestBody Map<String,String>b){String actor=jwt.getSubject();return scope.inTenant(tenant,actor,true,()->{
  if(!Set.of("preview","commit").contains(action))throw new ResponseStatusException(HttpStatus.NOT_FOUND);
  String kind=Rules.text(b.get("kind"),10);if(!Set.of("STUDENT","STAFF").contains(kind))throw new IllegalArgumentException();boolean students="STUDENT".equals(kind);
  UUID school=Rules.uuid(b.get("schoolId"));UUID clazz=students?Rules.uuid(b.get("classId")):null;String ref=Rules.text(b.get("reference"),80);String raw=b.get("rows");
  if(raw==null||raw.length()>100000||raw.isBlank())throw new IllegalArgumentException("Invalid import size");
  String digest=ImportRules.digest(kind,school.toString(),Objects.toString(clazz,""),raw);
  var existing=db.queryForList("select id,digest,row_count from import_batches where reference=?",ref);
  if(!existing.isEmpty()){var old=existing.getFirst();if(!digest.equals(old.get("digest")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Import reference already used for different content");return Map.of("id",old.get("id"),"rows",old.get("row_count"),"replayed",true);}
  List<ImportRules.Entry> rows;try{rows=ImportRules.parse(raw);}catch(IllegalArgumentException e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,e.getMessage());}
  List<String> errors=new ArrayList<>();
  if(db.queryForObject("select count(*) from schools where id=?",Long.class,school)!=1)errors.add("School not found");
  if(students&&db.queryForObject("select count(*) from classes where id=? and school_id=?",Long.class,clazz,school)!=1)errors.add("Class not found in school");
  if(students){long limit=db.queryForObject("select student_limit from tenants where id=?",Long.class,tenant);long count=db.queryForObject("select count(*) from students where active",Long.class);if(rows.size()>limit-count)errors.add("Student limit exceeded");}
  for(int i=0;i<rows.size();i++){var row=rows.get(i);long count=db.queryForObject(students?"select count(*) from students where school_id=? and admission_no=?":"select count(*) from staff where school_id=? and employee_no=?",Long.class,school,row.code());if(count>0)errors.add("Row "+(i+1)+": code already exists");}
  if("preview".equals(action))return Map.of("valid",errors.isEmpty(),"rows",rows.size(),"errors",errors,"digest",digest);
  if(!errors.isEmpty())throw new ResponseStatusException(HttpStatus.CONFLICT,String.join("; ",errors.subList(0,Math.min(10,errors.size()))));
  if(!digest.equals(b.get("digest")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Preview this exact batch before committing");
  UUID key=UUID.randomUUID();for(var row:rows){if(students)db.update("insert into students(tenant_id,id,school_id,class_id,admission_no,name) values(?,?,?,?,?,?)",tenant,UUID.randomUUID(),school,clazz,row.code(),row.name());else db.update("insert into staff(tenant_id,id,school_id,name,employee_no) values(?,?,?,?,?)",tenant,UUID.randomUUID(),school,row.name(),row.code());}
  db.update("insert into import_batches(tenant_id,id,reference,digest,kind,row_count,actor) values(?,?,?,?,?,?,?)",tenant,key,ref,digest,kind,rows.size(),actor);scope.audit(tenant,actor,"IMPORT_COMMITTED",key);return Map.of("id",key,"rows",rows.size(),"replayed",false);
 });}
}
