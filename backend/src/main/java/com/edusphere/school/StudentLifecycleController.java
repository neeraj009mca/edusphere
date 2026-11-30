package com.edusphere.school;

import com.edusphere.domain.PromotionRules;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/t/{tenant}/student-lifecycle")
public class StudentLifecycleController {
 private final JdbcTemplate db;private final TenantService scope;
 public StudentLifecycleController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static ResponseStatusException conflict(String why){return new ResponseStatusException(HttpStatus.CONFLICT,why);}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record unavailable");return rows.getFirst();}
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 private record Roster(UUID school,List<Map<String,Object>> students,String digest){}
 private Roster roster(UUID tenant,UUID source,UUID target){
  if(source.equals(target))throw new IllegalArgumentException("Select different classes");
  var from=one("select c.school_id,y.ends_on from classes c join academic_years y on y.tenant_id=c.tenant_id and y.school_id=c.school_id and y.label=c.academic_year where c.id=?",source);
  var to=one("select c.school_id,y.starts_on,y.closed_at from classes c join academic_years y on y.tenant_id=c.tenant_id and y.school_id=c.school_id and y.label=c.academic_year where c.id=?",target);
  UUID school=(UUID)from.get("school_id");
  if(!school.equals(to.get("school_id")))throw conflict("Promotion requires classes in the same school");
  LocalDate today=LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
  if(to.get("closed_at")!=null||!PromotionRules.laterYear(((java.sql.Date)from.get("ends_on")).toLocalDate(),((java.sql.Date)to.get("starts_on")).toLocalDate(),today))throw conflict("Choose a later open academic year that has started");
  var students=db.queryForList("select id,name,admission_no from students where class_id=? and active order by id limit 201",source);
  if(students.isEmpty()||students.size()>200)throw conflict("Promotion requires 1–200 active students in the source class");
  return new Roster(school,students,PromotionRules.digest(tenant,source,target,students.stream().map(r->(UUID)r.get("id")).toList()));
 }
 @GetMapping public ResponseEntity<?> overview(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  return scope.inTenant(tenant,j.getSubject(),true,()->ok(Map.of(
   "classes",db.queryForList("select c.id,c.name,c.academic_year,s.name school,y.starts_on,y.ends_on,y.closed_at from classes c join schools s on s.tenant_id=c.tenant_id and s.id=c.school_id join academic_years y on y.tenant_id=c.tenant_id and y.school_id=c.school_id and y.label=c.academic_year order by s.name,y.starts_on,c.name,c.id limit 200"),
   "runs",db.queryForList("select id,source_class_id,target_class_id,student_count,created_at,reason from promotion_runs order by created_at desc,id limit 100"),
   "documents",db.queryForList("select d.id,d.student_id,d.filename,d.digest,d.created_at,s.name student_name,coalesce(r.decision,'UNREVIEWED') decision from student_documents d join students s on s.tenant_id=d.tenant_id and s.id=d.student_id left join lateral (select decision from student_document_reviews where document_id=d.id order by created_at desc,id desc limit 1) r on true order by d.created_at desc,d.id limit 200")
  )));
 }
 public record Preview(UUID sourceClassId,UUID targetClassId){}
 @PostMapping("/promotions/preview") public ResponseEntity<?> preview(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Preview body){
  if(body.sourceClassId()==null||body.targetClassId()==null)throw new IllegalArgumentException("Classes required");
  return scope.inTenant(tenant,j.getSubject(),true,()->{var r=roster(tenant,body.sourceClassId(),body.targetClassId());return ok(Map.of("students",r.students(),"digest",r.digest(),"studentCount",r.students().size()));});
 }
 public record Commit(UUID requestId,UUID sourceClassId,UUID targetClassId,String digest,String reason,boolean confirmed){}
 @PostMapping("/promotions/commit") public ResponseEntity<?> commit(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Commit body){
  if(body.requestId()==null||body.sourceClassId()==null||body.targetClassId()==null||!body.confirmed()||body.digest()==null||!body.digest().matches("[0-9a-f]{64}"))throw new IllegalArgumentException("Reviewed promotion required");
  String actor=j.getSubject(),reason=Rules.text(body.reason(),500);
  return scope.inTenant(tenant,actor,true,()->{
   var existing=db.queryForList("select source_class_id,target_class_id,roster_digest,reason,student_count from promotion_runs where id=?",body.requestId());
   if(!existing.isEmpty()){
    var row=existing.getFirst();
    if(!body.sourceClassId().equals(row.get("source_class_id"))||!body.targetClassId().equals(row.get("target_class_id"))||!body.digest().equals(row.get("roster_digest"))||!reason.equals(row.get("reason")))throw conflict("Request ID already used");
    return ok(Map.of("id",body.requestId(),"studentCount",row.get("student_count"),"replayed",true));
   }
   var r=roster(tenant,body.sourceClassId(),body.targetClassId());
   if(!r.digest().equals(body.digest()))throw conflict("Roster changed; preview again");
   db.update("insert into promotion_runs(tenant_id,id,school_id,source_class_id,target_class_id,roster_digest,student_count,reason,actor) values(?,?,?,?,?,?,?,?,?)",tenant,body.requestId(),r.school(),body.sourceClassId(),body.targetClassId(),r.digest(),r.students().size(),reason,actor);
   for(var student:r.students()){
    UUID id=(UUID)student.get("id"),transition=UUID.randomUUID();
    db.update("insert into student_transitions(tenant_id,id,school_id,student_id,old_class_id,new_class_id,effective_on,reason,actor) values(?,?,?,?,?,?,(now() at time zone 'Asia/Kolkata')::date,?,?)",tenant,transition,r.school(),id,body.sourceClassId(),body.targetClassId(),reason,actor);
    if(db.update("update students set class_id=? where id=? and class_id=? and active",body.targetClassId(),id,body.sourceClassId())!=1)throw conflict("Roster changed; preview again");
    scope.audit(tenant,actor,"STUDENT_PROMOTED",id);
   }
   scope.audit(tenant,actor,"PROMOTION_RUN_COMMITTED",body.requestId());return ok(Map.of("id",body.requestId(),"studentCount",r.students().size(),"replayed",false));
  });
 }
 public record Review(UUID requestId,String decision,String evidenceReference,String reason){}
 @GetMapping("/documents/{id}/reviews") public ResponseEntity<?> reviews(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){
  return scope.inTenant(tenant,j.getSubject(),true,()->{one("select id from student_documents where id=?",id);return ok(db.queryForList("select id,decision,evidence_reference,reason,actor,created_at from student_document_reviews where document_id=? order by created_at desc,id desc limit 100",id));});
 }
 @PostMapping("/documents/{id}/reviews") public ResponseEntity<?> review(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Review body){
  if(body.requestId()==null)throw new IllegalArgumentException("Request ID required");
  String decision=PromotionRules.documentDecision(body.decision()),evidence=Rules.text(body.evidenceReference(),200),reason=Rules.text(body.reason(),500),actor=j.getSubject();
  return scope.inTenant(tenant,actor,true,()->{
   one("select id from student_documents where id=?",id);
   var old=db.queryForList("select document_id,decision,evidence_reference,reason,actor from student_document_reviews where id=?",body.requestId());
   if(!old.isEmpty()){
    var row=old.getFirst();
    if(!id.equals(row.get("document_id"))||!decision.equals(row.get("decision"))||!evidence.equals(row.get("evidence_reference"))||!reason.equals(row.get("reason"))||!actor.equals(row.get("actor")))throw conflict("Request ID already used");
    return ok(Map.of("id",body.requestId(),"replayed",true));
   }
   db.update("insert into student_document_reviews(tenant_id,id,document_id,decision,evidence_reference,reason,actor) values(?,?,?,?,?,?,?)",tenant,body.requestId(),id,decision,evidence,reason,actor);
   scope.audit(tenant,actor,"STUDENT_DOCUMENT_"+decision,id);return ok(Map.of("id",body.requestId(),"replayed",false));
  });
 }
}
