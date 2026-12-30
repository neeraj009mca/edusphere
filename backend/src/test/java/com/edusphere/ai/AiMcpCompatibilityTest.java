package com.edusphere.ai;

import com.edusphere.tenancy.TenantService;
import java.math.BigDecimal;
import java.util.*;
import java.util.function.Supplier;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AiMcpCompatibilityTest {
 final UUID tenant=UUID.randomUUID();final JdbcTemplate db=mock(JdbcTemplate.class);final TenantService scope=mock(TenantService.class);
 final AiModelGateway model=mock(AiModelGateway.class);final AiKnowledge knowledge=mock(AiKnowledge.class);final McpGateway mcp=mock(McpGateway.class);
 final Jwt jwt=Jwt.withTokenValue("test").header("alg","RS256").subject("admin").build();
 final AiAssistantController controller=new AiAssistantController(db,scope,model,knowledge,mcp,tenant.toString(),30,BigDecimal.ZERO,BigDecimal.ZERO);
 @BeforeEach void setup(){
  when(scope.inTenant(eq(tenant),eq("admin"),eq(false),any())).thenAnswer(i->((Supplier<?>)i.getArgument(3)).get());
  when(scope.role(tenant,"admin")).thenReturn("ADMIN");when(model.enabled()).thenReturn(true);when(model.provider()).thenReturn("openai");
  when(knowledge.retrieve(anyString(),anyString())).thenReturn(List.of());when(db.queryForObject(anyString(),eq(Long.class),eq(tenant))).thenReturn(0L);
  when(model.generate(anyString(),anyString())).thenReturn(new AiModelGateway.Answer("Approved report",1L,1L));
 }
 @Test void existingAiReportKeepsOriginalDataPathWhenMcpIsDisabled(){
  when(db.queryForMap(anyString())).thenReturn(Map.of("students",1,"staff",2,"schools",3,"classes",4,"present_today",5,"marked_today",6,"collected_minor",7,"outstanding_minor",8));
  var response=controller.chat(jwt,tenant,new AiAssistantController.Ask(UUID.randomUUID(),"overview",null));
  assertEquals(List.of("dashboard"),((Map<?,?>)response.getBody()).get("sources"));verify(mcp,never()).call(any(),any(),anyString(),anyMap());
  verify(model).generate(anyString(),contains("students=1"));
 }
 @Test void enabledMcpProvidesOnlySelectedTopicAggregatesToModel(){
  when(mcp.enabled(tenant)).thenReturn(true);
  when(mcp.call(tenant,jwt,"get_operations_snapshot",Map.of())).thenReturn(Map.of("attendance",Map.of("present",1,"marked",2),"fees",Map.of("collectedMinor",999),"enrollment",Map.of("activeStudents",10)));
  var response=controller.chat(jwt,tenant,new AiAssistantController.Ask(UUID.randomUUID(),"attendance",null));
  assertEquals(List.of("mcp:get_operations_snapshot"),((Map<?,?>)response.getBody()).get("sources"));verify(db,never()).queryForMap(anyString());
  verify(model).generate(anyString(),argThat(prompt->prompt.contains("present=1")&&!prompt.contains("999")&&!prompt.contains("activeStudents")));
 }
}
