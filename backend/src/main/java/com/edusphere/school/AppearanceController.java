package com.edusphere.school;
import com.edusphere.domain.Rules;
import com.edusphere.domain.CompletionRules;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;

@RestController @RequestMapping("/api/v1/t/{tenant}/appearance")
public class AppearanceController {
 private final JdbcTemplate db;private final TenantService scope;
 public AppearanceController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 private static final String SELECT="select s.id school_id,coalesce(b.display_name,s.name) display_name,coalesce(b.accent,'#3155a6') accent,coalesce(b.motto,'School workspace') motto,coalesce(b.initials,'E') initials,coalesce(b.default_theme,'LIGHT') default_theme,coalesce(b.density,'COMFORTABLE') density from schools s left join school_branding b on b.tenant_id=s.tenant_id and b.school_id=s.id ";
 @GetMapping public ResponseEntity<?> list(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant){
  return scope.inTenant(tenant,j.getSubject(),false,()->{
   String role=scope.role(tenant,j.getSubject());String actor=j.getSubject();
   var rows=switch(role){
    case "ADMIN" -> db.queryForList(SELECT+"order by s.name,s.id limit 200");
    case "TEACHER" -> db.queryForList(SELECT+"where exists(select 1 from teacher_classes tc join classes c on c.tenant_id=tc.tenant_id and c.id=tc.class_id where c.tenant_id=s.tenant_id and c.school_id=s.id and tc.subject=?) order by s.name,s.id limit 200",actor);
    case "PARENT","STUDENT" -> db.queryForList(SELECT+"where exists(select 1 from student_access sa join students st on st.tenant_id=sa.tenant_id and st.id=sa.student_id where st.tenant_id=s.tenant_id and st.school_id=s.id and st.active and sa.subject=?) order by s.name,s.id limit 200",actor);
    default -> throw TenantService.denied();
   };return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(rows);
  });
 }
 @PutMapping("/{school}") public Object save(@AuthenticationPrincipal Jwt j,@PathVariable UUID tenant,@PathVariable UUID school,@RequestBody Map<String,String>b){
  return scope.inTenant(tenant,j.getSubject(),true,()->{
   if(b==null||!b.keySet().equals(Set.of("displayName","accent","motto","initials","defaultTheme","density")))throw new IllegalArgumentException("Unexpected appearance fields");
   if(db.queryForObject("select count(*) from schools where id=?",Long.class,school)!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"School not found");
   String name=Rules.text(b.get("displayName"),150),accent=CompletionRules.color(b.get("accent")),motto=Rules.text(b.get("motto"),120),initials=Rules.text(b.get("initials"),4).toUpperCase(Locale.ROOT),theme=Rules.text(b.get("defaultTheme"),8),density=Rules.text(b.get("density"),12);
   if(!initials.matches("[A-Z0-9]{1,4}")||!Set.of("LIGHT","DARK").contains(theme)||!Set.of("COMFORTABLE","COMPACT").contains(density))throw new IllegalArgumentException("Invalid appearance setting");
   db.update("insert into school_branding(tenant_id,school_id,display_name,accent,motto,initials,default_theme,density) values(?,?,?,?,?,?,?,?) on conflict(tenant_id,school_id) do update set display_name=excluded.display_name,accent=excluded.accent,motto=excluded.motto,initials=excluded.initials,default_theme=excluded.default_theme,density=excluded.density",tenant,school,name,accent,motto,initials,theme,density);
   scope.audit(tenant,j.getSubject(),"SCHOOL_APPEARANCE_SAVED",school);return Map.of("id",school);
  });
 }
}
