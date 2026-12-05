package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.domain.ReportPdf;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/v1/t/{tenant}/question-papers")
public class QuestionPaperController {
 private final JdbcTemplate db;private final TenantService scope;
 public QuestionPaperController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 private static ResponseStatusException conflict(String msg){return new ResponseStatusException(HttpStatus.CONFLICT,msg);}
 private Map<String,Object> one(String sql,Object...args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Paper record unavailable");return rows.getFirst();}
 private boolean admin(UUID t,String actor){String role=scope.role(t,actor);if("ADMIN".equals(role))return true;if("TEACHER".equals(role))return false;throw TenantService.denied();}
 private void assigned(UUID t,String actor,UUID clazz,boolean admin){if(!admin&&db.queryForObject("select count(*) from teacher_classes where tenant_id=? and subject=? and class_id=?",Long.class,t,actor,clazz)!=1)throw TenantService.denied();}
 @GetMapping public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestParam(required=false) UUID classId,@RequestParam(required=false) UUID subjectId,@RequestParam(defaultValue="0") int offset){
  if(offset<0||offset>100000)throw new IllegalArgumentException("Invalid offset");String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   boolean admin=admin(tenant,actor);if(classId!=null)assigned(tenant,actor,classId,admin);
   var classes=admin?db.queryForList("select id,school_id,name,academic_year from classes where tenant_id=? order by name,id limit 200",tenant):db.queryForList("select c.id,c.school_id,c.name,c.academic_year from classes c join teacher_classes a on a.tenant_id=c.tenant_id and a.class_id=c.id where c.tenant_id=? and a.subject=? order by c.name,c.id limit 200",tenant,actor);
   var subjects=admin?db.queryForList("select id,school_id,name from subjects where tenant_id=? order by name,id limit 200",tenant):db.queryForList("select s.id,s.school_id,s.name from subjects s where s.tenant_id=? and exists(select 1 from teacher_classes a join classes c on c.tenant_id=a.tenant_id and c.id=a.class_id where a.tenant_id=s.tenant_id and c.school_id=s.school_id and a.subject=?) order by s.name,s.id limit 200",tenant,actor);
   String filter="where p.tenant_id=? ";var args=new ArrayList<Object>();args.add(tenant);
   if(!admin){filter+="and exists(select 1 from teacher_classes a where a.tenant_id=p.tenant_id and a.class_id=p.class_id and a.subject=?) ";args.add(actor);}
   if(classId!=null){filter+="and p.class_id=? ";args.add(classId);}if(subjectId!=null){filter+="and p.subject_id=? ";args.add(subjectId);}args.add(offset);
   var papers=db.queryForList("select p.id,p.title,p.class_id,p.subject_id,p.duration_minutes,p.total_marks,p.created_at,c.name class_name,s.name subject_name from question_papers p join classes c on c.tenant_id=p.tenant_id and c.id=p.class_id join subjects s on s.tenant_id=p.tenant_id and s.id=p.subject_id "+filter+"order by p.created_at desc,p.id limit 51 offset ?",args.toArray());
   var questions=classId==null||subjectId==null?List.<Map<String,Object>>of():db.queryForList("select q.id,q.question_key,q.version,q.topic,q.prompt,q.marks,q.difficulty from question_versions q join question_reviews r on r.tenant_id=q.tenant_id and r.version_id=q.id and r.decision='APPROVED' where q.tenant_id=? and q.class_id=? and q.subject_id=? order by q.created_at desc,q.id limit 200",tenant,classId,subjectId);
   return ok(Map.of("classes",classes,"subjects",subjects,"papers",papers.subList(0,Math.min(50,papers.size())),"questions",questions,"hasMore",papers.size()>50));
  });
 }
 public record Create(UUID requestId,UUID classId,UUID subjectId,String title,int durationMinutes,String instructions,List<UUID> questionIds,boolean confirmed){}
 @PostMapping public ResponseEntity<?> create(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Create b){
  if(b.requestId()==null||b.classId()==null||b.subjectId()==null||b.durationMinutes()<1||b.durationMinutes()>480||!b.confirmed()||b.questionIds()==null||b.questionIds().isEmpty()||b.questionIds().size()>50||b.questionIds().contains(null)||new HashSet<>(b.questionIds()).size()!=b.questionIds().size())throw new IllegalArgumentException("Review 1–50 distinct questions and a valid duration");
  String title=Rules.text(b.title(),150),instructions=Rules.text(b.instructions(),500),actor=j.getSubject();
  return scope.inTenant(tenant,actor,false,()->{
   boolean admin=admin(tenant,actor);assigned(tenant,actor,b.classId(),admin);
   var clazz=one("select school_id from classes where tenant_id=? and id=?",tenant,b.classId());var subject=one("select school_id from subjects where tenant_id=? and id=?",tenant,b.subjectId());if(!clazz.get("school_id").equals(subject.get("school_id")))throw conflict("Class and subject school mismatch");
   var old=db.queryForList("select class_id,subject_id,title,duration_minutes,instructions,actor from question_papers where tenant_id=? and id=?",tenant,b.requestId());
   if(!old.isEmpty()){var row=old.getFirst();var ids=db.queryForList("select version_id from question_paper_items where tenant_id=? and paper_id=? order by position",UUID.class,tenant,b.requestId());
    if(!b.classId().equals(row.get("class_id"))||!b.subjectId().equals(row.get("subject_id"))||!title.equals(row.get("title"))||b.durationMinutes()!=((Number)row.get("duration_minutes")).intValue()||!instructions.equals(row.get("instructions"))||!actor.equals(row.get("actor"))||!b.questionIds().equals(ids))throw conflict("Request ID already used");return ok(Map.of("id",b.requestId(),"replayed",true));}
   int total=0;Set<UUID> keys=new HashSet<>();
   for(UUID id:b.questionIds()){var q=one("select q.question_key,q.marks from question_versions q join question_reviews r on r.tenant_id=q.tenant_id and r.version_id=q.id and r.decision='APPROVED' where q.tenant_id=? and q.id=? and q.class_id=? and q.subject_id=?",tenant,id,b.classId(),b.subjectId());if(!keys.add((UUID)q.get("question_key")))throw conflict("Select only one version of each question");total+=((Number)q.get("marks")).intValue();}
   db.update("insert into question_papers(tenant_id,id,school_id,class_id,subject_id,title,duration_minutes,instructions,total_marks,actor) values(?,?,?,?,?,?,?,?,?,?)",tenant,b.requestId(),clazz.get("school_id"),b.classId(),b.subjectId(),title,b.durationMinutes(),instructions,total,actor);
   int pos=0;for(UUID id:b.questionIds())db.update("insert into question_paper_items(tenant_id,id,paper_id,version_id,position) values(?,?,?,?,?)",tenant,UUID.randomUUID(),b.requestId(),id,++pos);
   scope.audit(tenant,actor,"QUESTION_PAPER_CREATED",b.requestId());return ok(Map.of("id",b.requestId(),"replayed",false));
  });
 }
 @GetMapping("/{id}/download") public ResponseEntity<?> download(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestParam(defaultValue="json") String format,@RequestParam(defaultValue="false") boolean answerKey){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   boolean admin=admin(tenant,actor);var p=one("select p.title,p.class_id,p.duration_minutes,p.instructions,p.total_marks,c.name class_name,c.academic_year,s.name subject_name,sc.name school_name from question_papers p join classes c on c.tenant_id=p.tenant_id and c.id=p.class_id join subjects s on s.tenant_id=p.tenant_id and s.id=p.subject_id join schools sc on sc.tenant_id=p.tenant_id and sc.id=p.school_id where p.tenant_id=? and p.id=?",tenant,id);
   assigned(tenant,actor,(UUID)p.get("class_id"),admin);
   var rows=db.queryForList("select i.position,q.prompt,q.marks"+(answerKey?",q.answer":"")+" from question_paper_items i join question_versions q on q.tenant_id=i.tenant_id and q.id=i.version_id where i.tenant_id=? and i.paper_id=? order by i.position",tenant,id);
   String title=answerKey?"Confidential marking guide":"Question paper";var lines=new ArrayList<String>();lines.add(String.valueOf(p.get("title")));lines.add("School: "+p.get("school_name"));lines.add("Class: "+p.get("class_name")+" | "+p.get("academic_year"));lines.add("Subject: "+p.get("subject_name"));lines.add("Duration: "+p.get("duration_minutes")+" minutes | Total marks: "+p.get("total_marks"));lines.add("Instructions: "+p.get("instructions"));lines.add("");
   for(var row:rows){lines.add(row.get("position")+". ["+row.get("marks")+" marks]");lines.add(String.valueOf(row.get("prompt")));if(answerKey){lines.add("Marking guidance:");lines.add(String.valueOf(row.get("answer")));}lines.add("");}
   ResponseEntity<?> response=switch(format){case "json" -> ok(Map.of("title",title,"lines",lines));case "pdf" -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\""+(answerKey?"marking-guide":"question-paper")+".pdf\"").header("X-Content-Type-Options","nosniff").body(ReportPdf.render(title,lines));default -> throw new IllegalArgumentException("Unknown format");};
   scope.audit(tenant,actor,answerKey?"QUESTION_PAPER_KEY_DOWNLOADED":"QUESTION_PAPER_DOWNLOADED",id);return response;
  });
 }
}
