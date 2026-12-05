package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.domain.ReportPdf;
import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/v1/t/{tenant}/student-credentials")
public class CredentialController {
 private final JdbcTemplate db;private final TenantService scope;
 public CredentialController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static final String SELECT="select c.id,c.student_id,c.school_id,c.kind,c.school_name,c.student_name,c.admission_no,c.class_name,c.academic_year,c.issued_on,c.expires_on,c.purpose,c.created_at,r.created_at revoked_at,case when r.credential_id is not null then 'REVOKED' when c.expires_on<(now() at time zone 'Asia/Kolkata')::date then 'EXPIRED' else 'VALID' end status from student_credentials c left join credential_revocations r on r.tenant_id=c.tenant_id and r.credential_id=c.id ";
 private static ResponseEntity<?> ok(Object body){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);}
 private static ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
 private Map<String,Object> one(String sql,Object... args){var rows=db.queryForList(sql,args);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Credential record unavailable");return rows.getFirst();}
 private static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
 private boolean admin(UUID tenant,String actor){String role=scope.role(tenant,actor);if("ADMIN".equals(role))return true;if(Set.of("PARENT","STUDENT").contains(role))return false;throw TenantService.denied();}
 private Map<String,Object> visible(UUID tenant,String actor,UUID id){if(admin(tenant,actor))return one(SELECT+"where c.tenant_id=? and c.id=?",tenant,id);
  return one(SELECT+"where c.tenant_id=? and c.id=? and exists(select 1 from student_access a where a.tenant_id=c.tenant_id and a.student_id=c.student_id and a.subject=?)",tenant,id,actor);}
 @GetMapping public ResponseEntity<?> overview(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   boolean admin=admin(tenant,actor);
   var rows=admin?db.queryForList(SELECT+"where c.tenant_id=? order by c.created_at desc,c.id limit 200",tenant):db.queryForList(SELECT+"where c.tenant_id=? and exists(select 1 from student_access a where a.tenant_id=c.tenant_id and a.student_id=c.student_id and a.subject=?) order by c.created_at desc,c.id limit 200",tenant,actor);
   return ok(Map.of("credentials",rows,"students",admin?db.queryForList("select id,name,admission_no from students where tenant_id=? and active order by name,id limit 200",tenant):List.of()));
  });
 }
 public record Issue(UUID requestId,UUID studentId,String kind,String expiresOn,String purpose){}
 @PostMapping public ResponseEntity<?> issue(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@RequestBody Issue b){
  if(b.requestId()==null||b.studentId()==null||!Set.of("BONAFIDE","STUDENT_ID").contains(b.kind()==null?"":b.kind()))throw new IllegalArgumentException("Student and credential type required");
  LocalDate expiry=Rules.date(b.expiresOn());String purpose=Rules.text(b.purpose(),200),actor=j.getSubject();
  return scope.inTenant(tenant,actor,true,()->{
   var old=db.queryForList("select student_id,kind,expires_on,purpose,actor from student_credentials where tenant_id=? and id=?",tenant,b.requestId());
   if(!old.isEmpty()){var row=old.getFirst();if(!b.studentId().equals(row.get("student_id"))||!b.kind().equals(row.get("kind"))||!expiry.toString().equals(row.get("expires_on").toString())||!purpose.equals(row.get("purpose"))||!actor.equals(row.get("actor")))throw conflict("Request ID already used");return ok(Map.of("id",b.requestId(),"replayed",true));}
   LocalDate issued=today();if(expiry.isBefore(issued)||expiry.isAfter(issued.plusDays(366)))throw new IllegalArgumentException("Expiry must be within 366 days");
   var st=one("select s.school_id,s.name student_name,s.admission_no,c.name class_name,c.academic_year,sc.name school_name from students s join classes c on c.tenant_id=s.tenant_id and c.id=s.class_id join schools sc on sc.tenant_id=s.tenant_id and sc.id=s.school_id where s.tenant_id=? and s.id=? and s.active",tenant,b.studentId());
   db.update("insert into student_credentials(tenant_id,id,student_id,school_id,kind,school_name,student_name,admission_no,class_name,academic_year,issued_on,expires_on,purpose,actor) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",tenant,b.requestId(),b.studentId(),st.get("school_id"),b.kind(),st.get("school_name"),st.get("student_name"),st.get("admission_no"),st.get("class_name"),st.get("academic_year"),issued,expiry,purpose,actor);
   scope.audit(tenant,actor,"STUDENT_CREDENTIAL_ISSUED",b.requestId());return ok(Map.of("id",b.requestId(),"replayed",false));
  });
 }
 public record Revoke(String reason){}
 @PostMapping("/{id}/revoke") public ResponseEntity<?> revoke(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestBody Revoke b){
  String reason=Rules.text(b.reason(),500),actor=j.getSubject();return scope.inTenant(tenant,actor,true,()->{
   one("select id from student_credentials where tenant_id=? and id=?",tenant,id);
   var old=db.queryForList("select reason,actor from credential_revocations where tenant_id=? and credential_id=?",tenant,id);
   if(!old.isEmpty()){if(!reason.equals(old.getFirst().get("reason"))||!actor.equals(old.getFirst().get("actor")))throw conflict("Credential already revoked");return ok(Map.of("id",id,"replayed",true));}
   db.update("insert into credential_revocations(tenant_id,credential_id,reason,actor) values(?,?,?,?)",tenant,id,reason,actor);scope.audit(tenant,actor,"STUDENT_CREDENTIAL_REVOKED",id);return ok(Map.of("id",id,"replayed",false));
  });
 }
 @GetMapping("/{id}") public ResponseEntity<?> verify(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id){
  return scope.inTenant(tenant,j.getSubject(),false,()->ok(visible(tenant,j.getSubject(),id)));
 }
 @GetMapping("/{id}/download") public ResponseEntity<?> download(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID id,@RequestParam(defaultValue="pdf") String format){
  String actor=j.getSubject();return scope.inTenant(tenant,actor,false,()->{
   var row=visible(tenant,actor,id);if(!"VALID".equals(row.get("status")))throw conflict("Credential is expired or revoked");
   String title="BONAFIDE".equals(row.get("kind"))?"Bonafide certificate":"Student identity credential";
   var lines=List.of("School: "+row.get("school_name"),"Student: "+row.get("student_name"),"Admission number: "+row.get("admission_no"),"Class: "+row.get("class_name"),"Academic year: "+row.get("academic_year"),"Issued: "+row.get("issued_on"),"Expires: "+row.get("expires_on"),"Purpose: "+row.get("purpose"),"Credential number: "+id,"School-issued record. Verify current status in the authorized EduSphere workspace.");
   ResponseEntity<?> response=switch(format){
    case "pdf" -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"student-credential.pdf\"").header("X-Content-Type-Options","nosniff").body(ReportPdf.render(title,lines));
    case "json" -> ok(Map.of("title",title,"lines",lines));
    case "text" -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(new MediaType("text","plain",java.nio.charset.StandardCharsets.UTF_8)).header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"student-credential.txt\"").header("X-Content-Type-Options","nosniff").body(title+"\n\n"+String.join("\n",lines)+"\n");
    default -> throw new IllegalArgumentException("Unknown credential format");
   };scope.audit(tenant,actor,"STUDENT_CREDENTIAL_DOWNLOAD",id);return response;
  });
 }
}
