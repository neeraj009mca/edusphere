package com.edusphere.ai;

import com.edusphere.tenancy.TenantService;
import java.util.*;
import java.util.function.Supplier;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AssistantRecordsControllerTest {
 final UUID tenant=UUID.randomUUID(),student=UUID.randomUUID();
 final JdbcTemplate db=mock(JdbcTemplate.class);final TenantService scope=mock(TenantService.class);
 final Jwt jwt=Jwt.withTokenValue("test").header("alg","RS256").subject("admin").build();
 final AssistantRecordsController controller=new AssistantRecordsController(db,scope);
 @BeforeEach void setup(){when(scope.inTenant(eq(tenant),eq("admin"),eq(true),any())).thenAnswer(i->((Supplier<?>)i.getArgument(3)).get());}
 @Test void unauthorizedUsersCannotQueryRecords(){
  when(scope.inTenant(eq(tenant),eq("admin"),eq(true),any())).thenThrow(TenantService.denied());
  assertThrows(ResponseStatusException.class,()->controller.fees(jwt,tenant,student,25,0));verifyNoInteractions(db);
 }
 @Test void nonexistentOrForeignStudentStopsBeforeAttendanceQuery(){
  when(db.queryForList(anyString(),eq(tenant),eq(student))).thenReturn(List.of());
  assertThrows(ResponseStatusException.class,()->controller.attendance(jwt,tenant,student,"2026-12-01","2026-12-11",25,0));
  verify(db,times(1)).queryForList(anyString(),eq(tenant),eq(student));
 }
 @Test void invalidPaginationAndDateRangeAreRejectedBeforeQuerying(){
  assertThrows(IllegalArgumentException.class,()->controller.fees(jwt,tenant,student,101,0));
  assertThrows(IllegalArgumentException.class,()->controller.attendance(jwt,tenant,student,"2026-12-11","2026-12-01",25,0));
  assertThrows(IllegalArgumentException.class,()->controller.attendance(jwt,tenant,student,"2024-01-01","2026-12-01",25,0));verifyNoInteractions(db);
 }
 @Test void feeTotalsCoverAllInvoicesAndRowsArePaginated(){
  when(db.queryForList(anyString(),eq(tenant),eq(student))).thenReturn(List.of(Map.of("id",student)));
  when(db.queryForList(anyString(),eq(tenant),eq(student),eq(2),eq(0))).thenReturn(List.of(Map.of("id","one"),Map.of("id","two")));
  when(db.queryForMap(anyString(),eq(tenant),eq(student))).thenReturn(Map.of("amount",10000,"paid",2500,"outstanding",7500));
  var response=controller.fees(jwt,tenant,student,1,0);var body=(Map<?,?>)response.getBody();
  assertEquals("no-store",response.getHeaders().getFirst("Cache-Control"));assertEquals(1,((List<?>)body.get("rows")).size());assertEquals(1,body.get("nextOffset"));
  assertEquals(Map.of("amountMinor",10000,"paidMinor",2500,"outstandingMinor",7500),body.get("totals"));
 }
}
