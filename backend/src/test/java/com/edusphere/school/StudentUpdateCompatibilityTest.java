package com.edusphere.school;

import com.edusphere.tenancy.TenantService;
import java.util.*;
import java.util.function.Supplier;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StudentUpdateCompatibilityTest {
 final UUID tenant=UUID.randomUUID(),student=UUID.randomUUID();final JdbcTemplate db=mock(JdbcTemplate.class);final TenantService scope=mock(TenantService.class);
 final Jwt jwt=Jwt.withTokenValue("test").header("alg","RS256").subject("admin").build();final SchoolController controller=new SchoolController(db,scope);
 @BeforeEach void setup(){when(scope.inTenant(eq(tenant),eq("admin"),eq(true),any())).thenAnswer(i->((Supplier<?>)i.getArgument(3)).get());}
 @Test void existingNameOnlyUpdateUsesOriginalQueryAndAudit(){
  when(db.update("update students set name=? where id=?","After",student)).thenReturn(1);
  assertEquals(Map.of("id",student),controller.updateStudent(jwt,tenant,student,Map.of("name","After")));
  verify(scope).audit(tenant,"admin","STUDENT_UPDATE",student);
 }
 @Test void existingMissingStudentStillReturnsNotFound(){
  var error=assertThrows(ResponseStatusException.class,()->controller.updateStudent(jwt,tenant,student,Map.of("name","After")));assertEquals(404,error.getStatusCode().value());
 }
 @Test void stalePreviewFailsWithoutAudit(){
  var error=assertThrows(ResponseStatusException.class,()->controller.updateStudent(jwt,tenant,student,Map.of("name","After","expectedName","Before")));assertEquals(409,error.getStatusCode().value());
  verify(scope,never()).audit(any(),anyString(),anyString(),any());
 }
}
