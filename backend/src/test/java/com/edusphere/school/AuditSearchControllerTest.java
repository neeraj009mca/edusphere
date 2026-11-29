package com.edusphere.school;
import com.edusphere.tenancy.TenantService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.springframework.web.server.ResponseStatusException;
class AuditSearchControllerTest {
 private final UUID tenant=UUID.randomUUID();private final JdbcTemplate db=mock(JdbcTemplate.class);private final TenantService scope=mock(TenantService.class);
 private final Jwt jwt=Jwt.withTokenValue("test").header("alg","RS256").subject("admin").build();
 private final AuditSearchController controller=new AuditSearchController(db,scope);
 private void authorize(){when(scope.inTenant(eq(tenant),eq("admin"),eq(true),any())).thenAnswer(i->((Supplier<?>)i.getArgument(3)).get());}
 @Test void deniesBeforeAnyAuditDataIsQueried(){
  when(scope.inTenant(eq(tenant),eq("admin"),eq(true),any())).thenThrow(TenantService.denied());
  assertThrows(ResponseStatusException.class,()->controller.search(jwt,tenant,"","",null,null,null,25,null,null));verifyNoInteractions(db);
 }
 @Test void returnsBoundedPageWithDecimalIds(){
  authorize();when(db.queryForObject(anyString(),eq(Long.class),eq(tenant))).thenReturn(100L);
  when(db.queryForList(anyString(),any(Object[].class))).thenReturn(List.of(Map.of("id","100"),Map.of("id","99")));
  var response=controller.search(jwt,tenant,"","",null,null,null,1,null,null);Map<?,?> body=(Map<?,?>)response.getBody();
  assertEquals("no-store",response.getHeaders().getFirst("Cache-Control"));assertEquals("100",body.get("through"));assertEquals("100",body.get("nextBefore"));assertEquals(1,((List<?>)body.get("rows")).size());
 }
 @Test void continuationKeepsBoundaryAndDoesNotFetchNewMaximum(){
  authorize();when(db.queryForList(anyString(),any(Object[].class))).thenReturn(List.of(Map.of("id","98")));
  var body=(Map<?,?>)controller.search(jwt,tenant,"","",null,null,null,25,"99","100").getBody();
  assertEquals("100",body.get("through"));assertNull(body.get("nextBefore"));verify(db,never()).queryForObject(anyString(),eq(Long.class),eq(tenant));
 }
}
