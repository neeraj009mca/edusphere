package com.edusphere.ai;

import com.edusphere.tenancy.TenantService;
import java.time.*;
import java.util.*;
import java.util.function.Supplier;
import org.junit.jupiter.api.*;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class McpAssistantControllerTest {
 final UUID tenant=UUID.randomUUID(),student=UUID.randomUUID();
 final TenantService scope=mock(TenantService.class);
 final McpGateway mcp=mock(McpGateway.class);
 final Jwt jwt=Jwt.withTokenValue("test").header("alg","RS256").subject("admin-a").build();
 Instant now=Instant.parse("2026-12-11T10:00:00Z");
 final Clock clock=new Clock(){public java.time.ZoneId getZone(){return ZoneOffset.UTC;}public Clock withZone(ZoneId zone){return this;}public Instant instant(){return now;}};
 final McpAssistantController controller=new McpAssistantController(scope,mcp,clock);
 @BeforeEach void setup(){
  when(scope.inTenant(any(),anyString(),eq(true),any())).thenAnswer(i->((Supplier<?>)i.getArgument(3)).get());
  when(mcp.enabled(tenant)).thenReturn(true);when(mcp.writesEnabled(tenant)).thenReturn(true);
  when(mcp.call(eq(tenant),eq(jwt),eq("get_student"),anyMap())).thenReturn(Map.of("name","Before","admission_no","S01"));
  when(mcp.call(eq(tenant),eq(jwt),eq("update_student_name"),anyMap())).thenReturn(Map.of("id",student));
 }
 UUID preview(){var response=controller.preview(jwt,tenant,new McpAssistantController.Change(student,"After"));assertEquals("no-store",response.getHeaders().getFirst("Cache-Control"));return (UUID)((Map<?,?>)response.getBody()).get("confirmationId");}
 @Test void denialPreventsAnyMcpCall(){
  when(scope.inTenant(any(),anyString(),eq(true),any())).thenThrow(TenantService.denied());
  assertThrows(ResponseStatusException.class,()->controller.query(jwt,tenant,new McpAssistantController.Query("search_students",Map.of())));verifyNoInteractions(mcp);
 }
 @Test void readEndpointCannotInvokeWritesOrUnknownTools(){
  for(String name:List.of("update_student_name","arbitrary_tool"))assertThrows(IllegalArgumentException.class,()->controller.query(jwt,tenant,new McpAssistantController.Query(name,Map.of())));
  verify(mcp,never()).call(any(),any(),anyString(),anyMap());
 }
 @Test void confirmationIsBoundToExactPreviewAndConsumedOnce(){
  UUID id=preview();controller.confirm(jwt,tenant,new McpAssistantController.Confirm(id));
  verify(mcp).call(tenant,jwt,"update_student_name",Map.of("studentId",student.toString(),"expectedName","Before","name","After","confirm",true));
  assertThrows(ResponseStatusException.class,()->controller.confirm(jwt,tenant,new McpAssistantController.Confirm(id)));
  verify(mcp,times(1)).call(eq(tenant),eq(jwt),eq("update_student_name"),anyMap());
 }
 @Test void anotherSubjectAndTenantCannotConsumeConfirmation(){
  UUID id=preview();Jwt other=Jwt.withTokenValue("other").header("alg","RS256").subject("admin-b").build();UUID foreign=UUID.randomUUID();
  when(mcp.enabled(foreign)).thenReturn(true);when(mcp.writesEnabled(foreign)).thenReturn(true);
  assertThrows(ResponseStatusException.class,()->controller.confirm(other,tenant,new McpAssistantController.Confirm(id)));
  assertThrows(ResponseStatusException.class,()->controller.confirm(jwt,foreign,new McpAssistantController.Confirm(id)));
  controller.confirm(jwt,tenant,new McpAssistantController.Confirm(id));
 }
 @Test void expiryRevocationAndWriteDisablePreventMutation(){
  UUID id=preview();now=now.plusSeconds(301);
  assertThrows(ResponseStatusException.class,()->controller.confirm(jwt,tenant,new McpAssistantController.Confirm(id)));
  when(mcp.writesEnabled(tenant)).thenReturn(false);
  assertThrows(ResponseStatusException.class,()->controller.preview(jwt,tenant,new McpAssistantController.Change(student,"After")));
  verify(mcp,never()).call(eq(tenant),eq(jwt),eq("update_student_name"),anyMap());
 }
 @Test void failedWriteCannotBeReplayed(){
  UUID id=preview();when(mcp.call(eq(tenant),eq(jwt),eq("update_student_name"),anyMap())).thenThrow(new RuntimeException("network"));
  assertThrows(RuntimeException.class,()->controller.confirm(jwt,tenant,new McpAssistantController.Confirm(id)));
  assertThrows(ResponseStatusException.class,()->controller.confirm(jwt,tenant,new McpAssistantController.Confirm(id)));
  verify(mcp,times(1)).call(eq(tenant),eq(jwt),eq("update_student_name"),anyMap());
 }
 @Test void readsReauthorizeAfterNetworkWork(){
  when(mcp.call(eq(tenant),eq(jwt),eq("search_students"),anyMap())).thenAnswer(i->{when(scope.inTenant(any(),anyString(),eq(true),any())).thenThrow(TenantService.denied());return Map.of("rows",List.of());});
  assertThrows(ResponseStatusException.class,()->controller.query(jwt,tenant,new McpAssistantController.Query("search_students",Map.of())));
 }
}
