package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/v1/t/{tenant}/question-bank")
public class QuestionBankController {
 private final JdbcTemplate db;private final TenantService scope;
 public QuestionBankController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object...args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Question record unavailable");return rows.getFirst();}
 private boolean admin(UUID tenant,String actor){String role=scope.role(tenant,actor);if("ADMIN".equals(role))return true;if("TEACHER".equals(role))return false;throw TenantService.denied();}
 private void assigned(UUID tenant,String actor,UUID clazz,boolean admin){if(!admin&&db.queryForObject("select count(*) from teacher_classes where tenant_id=? and subject=? and class_id=?",Long.class,tenant,actor,clazz)!=1)throw TenantService.denied();}
 private static final String SELECT="select q.id,q.question_key,q.version,q.class_id,q.subject_id,q.kind,q.difficulty,q.topic,q.prompt,q.answer,q.marks,q.actor,q.created_at,c.name class_name,s.name subject_name,coalesce(r.decision,'PENDING') decision,r.reason review_reason from question_versions q join classes c on c.tenant_id=q.tenant_id and c.id=q.class_id join subjects s on s.tenant_id=q.tenant_id and s.id=q.subject_id left join question_reviews r on r.tenant_id=q.tenant_id and r.version_id=q.id ";
 @GetMapping public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestParam(required=false) UUID classId,@RequestParam(required=false) UUID subjectId,@RequestParam(defaultValue="0") int offset){
  if(offset<0||offset>100000)throw new IllegalArgumentException("Invalid offset");String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   boolean admin=admin(tenant,actor);if(classId!=null)assigned(tenant,actor,classId,admin);
   String filter="where q.tenant_id=? ";var args=new ArrayList<Object>();args.add(tenant);
   if(!admin){filter+="and exists(select 1 from teacher_classes a where a.tenant_id=q.tenant_id and a.class_id=q.class_id and a.subject=?) and (q.actor=? or r.decision='APPROVED') ";args.add(actor);args.add(actor);}
   if(classId!=null){filter+="and q.class_id=? ";args.add(classId);}if(subjectId!=null){filter+="and q.subject_id=? ";args.add(subjectId);}
   args.add(offset);var rows=db.queryForList(SELECT+filter+"order by q.created_at desc,q.id limit 51 offset ?",args.toArray());
   var classes=admin?db.queryForList("select id,school_id,name,academic_year from classes where tenant_id=? order by name,id limit 200",tenant):db.queryForList("select c.id,c.school_id,c.name,c.academic_year from classes c join teacher_classes a on a.tenant_id=c.tenant_id and a.class_id=c.id where c.tenant_id=? and a.subject=? order by c.name,c.id limit 200",tenant,actor);
   var subjects=admin?db.queryForList("select id,school_id,name from subjects where tenant_id=? order by name,id limit 200",tenant):db.queryForList("select s.id,s.school_id,s.name from subjects s where s.tenant_id=? and exists(select 1 from teacher_classes a join classes c on c.tenant_id=a.tenant_id and c.id=a.class_id where a.tenant_id=s.tenant_id and c.school_id=s.school_id and a.subject=?) order by s.name,s.id limit 200",tenant,actor);
   return ok(Map.of("rows",rows.subList(0,Math.min(50,rows.size())),"hasMore",rows.size()>50,"classes",classes,"subjects",subjects));
  });
 }
 public record Draft(UUID requestId,UUID previousVersionId,UUID classId,UUID subjectId,String kind,String difficulty,String topic,String prompt,String answer,int marks){}
 @PostMapping public ResponseEntity<?> create(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Draft b){
  if(b.requestId()==null||b.classId()==null||b.subjectId()==null||!Set.of("OBJECTIVE","DESCRIPTIVE").contains(b.kind()==null?"":b.kind())||!Set.of("EASY","MEDIUM","HARD").contains(b.difficulty()==null?"":b.difficulty())||b.marks()<1||b.marks()>100)throw new IllegalArgumentException("Invalid question fields");
  String actor=j.getSubject(),topic=Rules.text(b.topic(),120),prompt=Rules.text(b.prompt(),2000),answer=Rules.text(b.answer(),2000);
  return scope.inTenant(tenant,actor,false,()->{
   boolean admin=admin(tenant,actor);assigned(tenant,actor,b.classId(),admin);
   var clazz=one("select school_id from classes where tenant_id=? and id=?",tenant,b.classId());
   var subject=one("select school_id from subjects where tenant_id=? and id=?",tenant,b.subjectId());
   if(!clazz.get("school_id").equals(subject.get("school_id")))throw conflict("Subject must belong to the class school");
   UUID key=b.requestId();int version=1;
   if(b.previousVersionId()!=null){var previous=one("select question_key,version,class_id,subject_id,actor from question_versions where tenant_id=? and id=?",tenant,b.previousVersionId());
    if(!admin&&!actor.equals(previous.get("actor")))throw TenantService.denied();
    if(!b.classId().equals(previous.get("class_id"))||!b.subjectId().equals(previous.get("subject_id")))throw conflict("Revision must retain class and subject");
    key=(UUID)previous.get("question_key");version=((Number)previous.get("version")).intValue()+1;
   }
   var old=db.queryForList("select question_key,version,class_id,subject_id,kind,difficulty,topic,prompt,answer,marks,actor from question_versions where tenant_id=? and id=?",tenant,b.requestId());
   if(!old.isEmpty()){var row=old.getFirst();if(!key.equals(row.get("question_key"))||version!=((Number)row.get("version")).intValue()||!b.classId().equals(row.get("class_id"))||!b.subjectId().equals(row.get("subject_id"))||!b.kind().equals(row.get("kind"))||!b.difficulty().equals(row.get("difficulty"))||!topic.equals(row.get("topic"))||!prompt.equals(row.get("prompt"))||!answer.equals(row.get("answer"))||b.marks()!=((Number)row.get("marks")).intValue()||!actor.equals(row.get("actor")))throw conflict("Request ID already used");return ok(Map.of("id",b.requestId(),"replayed",true));}
   if(version>1&&db.queryForObject("select max(version) from question_versions where tenant_id=? and question_key=?",Integer.class,tenant,key)!=version-1)throw conflict("A newer version already exists");
   db.update("insert into question_versions(tenant_id,id,question_key,version,school_id,class_id,subject_id,kind,difficulty,topic,prompt,answer,marks,actor) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",tenant,b.requestId(),key,version,clazz.get("school_id"),b.classId(),b.subjectId(),b.kind(),b.difficulty(),topic,prompt,answer,b.marks(),actor);
   scope.audit(tenant,actor,"QUESTION_VERSION_CREATED",b.requestId());return ok(Map.of("id",b.requestId(),"replayed",false));
  });
 }
 public record Review(String decision,String reason){}
 @PostMapping("/{id}/review") public ResponseEntity<?> review(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Review b){
  if(!Set.of("APPROVED","REJECTED").contains(b.decision()==null?"":b.decision()))throw new IllegalArgumentException("Invalid review decision");
  String actor=j.getSubject(),reason=Rules.text(b.reason(),500);return scope.inTenant(tenant,actor,true,()->{
   one("select id from question_versions where tenant_id=? and id=?",tenant,id);
   var old=db.queryForList("select decision,reason,actor from question_reviews where tenant_id=? and version_id=?",tenant,id);
   if(!old.isEmpty()){var row=old.getFirst();if(!b.decision().equals(row.get("decision"))||!reason.equals(row.get("reason"))||!actor.equals(row.get("actor")))throw conflict("Version already reviewed");return ok(Map.of("id",id,"replayed",true));}
   db.update("insert into question_reviews(tenant_id,version_id,decision,reason,actor) values(?,?,?,?,?)",tenant,id,b.decision(),reason,actor);
   scope.audit(tenant,actor,"QUESTION_"+b.decision(),id);return ok(Map.of("id",id,"replayed",false));
  });
 }
}
