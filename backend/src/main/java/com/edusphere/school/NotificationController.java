package com.edusphere.school;
import com.edusphere.tenancy.TenantService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@RestController
@RequestMapping("/api/v1/t/{tenant}/notifications")
public class NotificationController {
 private final JdbcTemplate db;private final TenantService scope;
 public NotificationController(JdbcTemplate db,TenantService scope){this.db=db;this.scope=scope;}
 @GetMapping public Object list(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant){return scope.inTenant(tenant,jwt.getSubject(),false,()->db.queryForList("select id,kind,created_at,read_at from user_notifications where subject=? order by created_at desc,id limit 200",jwt.getSubject()));}
 @PutMapping("/{key}/read") public Object read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID tenant,@PathVariable UUID key){return scope.inTenant(tenant,jwt.getSubject(),false,()->{if(db.update("update user_notifications set read_at=coalesce(read_at,now()) where id=? and subject=?",key,jwt.getSubject())!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Notification not found");return Map.of("id",key);});}
}
