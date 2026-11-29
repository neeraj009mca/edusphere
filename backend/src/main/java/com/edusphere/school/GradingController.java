package com.edusphere.school;
import com.edusphere.domain.GradeRules;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController @RequestMapping("/api/v1/t/{tenant}/grading")
public class GradingController {
 private final JdbcTemplate db;private final TenantService scope;
 public GradingController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");return rows.getFirst();}
 private static ResponseStatusException conflict(String why){return new ResponseStatusException(HttpStatus.CONFLICT,why);}
 private static void exact(Map<String,String>b,String... keys){if(b==null||!b.keySet().equals(Set.of(keys)))throw new IllegalArgumentException("Unexpected fields");}
 @GetMapping("/{resource}") public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable String resource,@RequestParam(defaultValue="0") int offset){
  if(offset<0||offset>100000)throw new IllegalArgumentException("Invalid offset");
  return scope.inTenant(tenant,j.getSubject(),true,()->ResponseEntity.ok().header("Cache-Control","no-store").body(db.queryForList(switch(resource){
   case "schemes" -> "select id,school_id,code,version,bands,created_at from grading_schemes order by id limit 100 offset ?";
   case "assignments" -> "select a.id,a.exam_id,a.scheme_id,s.code,s.version,a.created_at from exam_grade_assignments a join grading_schemes s on s.tenant_id=a.tenant_id and s.id=a.scheme_id order by a.id limit 100 offset ?";
   default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown resource");
  },offset)));
 }
 @PostMapping("/schemes") public Object scheme(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"schoolId","code","version","bands");UUID school=Rules.uuid(b.get("schoolId"));one("select id from schools where id=?",school);
   String code=Rules.text(b.get("code"),40);int version=Integer.parseInt(Rules.text(b.get("version"),9));if(version<1)throw new IllegalArgumentException("Invalid version");
   String bands=GradeRules.canonical(b.get("bands"));var prior=db.queryForList("select id,bands from grading_schemes where school_id=? and code=? and version=?",school,code,version);
   if(!prior.isEmpty()){var row=prior.getFirst();if(bands.equals(row.get("bands")))return Map.of("id",row.get("id"),"replayed",true);throw conflict("Grading version already exists");}
   UUID id=UUID.randomUUID();db.update("insert into grading_schemes(tenant_id,id,school_id,code,version,bands,created_by) values(?,?,?,?,?,?,?)",tenant,id,school,code,version,bands,j.getSubject());
   scope.audit(tenant,j.getSubject(),"GRADING_SCHEME_CREATED",id);return Map.of("id",id);
  });
 }
 @PostMapping("/assignments") public Object assign(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   exact(b,"examId","schemeId");UUID exam=Rules.uuid(b.get("examId")),scheme=Rules.uuid(b.get("schemeId"));
   var row=one("select e.published,c.school_id from exams e join classes c on c.tenant_id=e.tenant_id and c.id=e.class_id where e.id=?",exam);
   one("select id from grading_schemes where id=? and school_id=?",scheme,row.get("school_id"));
   var prior=db.queryForList("select id,scheme_id from exam_grade_assignments where exam_id=?",exam);
   if(!prior.isEmpty()){var existing=prior.getFirst();if(scheme.equals(existing.get("scheme_id")))return Map.of("id",existing.get("id"),"replayed",true);throw conflict("Exam already has an immutable grading assignment");}
   if(Boolean.TRUE.equals(row.get("published")))throw conflict("Published exam is locked");
   UUID id=UUID.randomUUID();db.update("insert into exam_grade_assignments(tenant_id,id,exam_id,scheme_id,created_by) values(?,?,?,?,?)",tenant,id,exam,scheme,j.getSubject());
   scope.audit(tenant,j.getSubject(),"EXAM_GRADING_ASSIGNED",id);return Map.of("id",id);
  });
 }
}
