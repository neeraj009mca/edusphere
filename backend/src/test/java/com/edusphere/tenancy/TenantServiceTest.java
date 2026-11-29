package com.edusphere.tenancy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TenantServiceTest {
 private static final String MEMBERSHIP = "select m.role,t.status from memberships m join tenants t on t.id=m.tenant_id where m.tenant_id=? and m.subject=? and m.active";
 private static final String LOCK = "select id from tenants where id=? for update";
 private static final String CONTEXT = "select set_config('edu.tenant',?,true)";
 private final UUID tenant=UUID.randomUUID();
 private final String subject="user-subject";
 private final JdbcTemplate db=mock(JdbcTemplate.class);
 private final TransactionTemplate tx=mock(TransactionTemplate.class);
 private final TenantService service=new TenantService(db,tx,"disabled");
 private final Supplier<String> action=mock(Supplier.class);
 @BeforeEach void transaction(){
  when(tx.execute(any())).thenAnswer(invocation->{
   TransactionCallback<?> callback=invocation.getArgument(0);
   return callback.doInTransaction(new SimpleTransactionStatus());
  });
 }
 private List<Map<String,Object>> member(String role,String status){return List.of(Map.of("role",role,"status",status));}
 private void denied(boolean admin){assertEquals(403,assertThrows(ResponseStatusException.class,()->service.inTenant(tenant,subject,admin,action)).getStatusCode().value());verifyNoInteractions(action);}
 @Test void nonMemberNeverLocksTenant(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(List.of());denied(false);verify(db,never()).queryForList(LOCK,tenant);verify(db,never()).queryForObject(CONTEXT,String.class,tenant.toString());}
 @Test void unauthorizedRoleNeverLocksTenant(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(member("TEACHER","ACTIVE"));denied(true);verify(db,never()).queryForList(LOCK,tenant);}
 @Test void suspendedTenantNeverLocks(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(member("ADMIN","SUSPENDED"));denied(true);verify(db,never()).queryForList(LOCK,tenant);}
 @Test void membershipRevocationAfterPreflightDenies(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(member("ADMIN","ACTIVE"));when(db.queryForList(MEMBERSHIP+" for share of m",tenant,subject)).thenReturn(List.of());denied(true);verify(db).queryForList(LOCK,tenant);verify(db,never()).queryForObject(CONTEXT,String.class,tenant.toString());}
 @Test void roleDowngradeAfterPreflightDenies(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(member("ADMIN","ACTIVE"));when(db.queryForList(MEMBERSHIP+" for share of m",tenant,subject)).thenReturn(member("TEACHER","ACTIVE"));denied(true);verify(db,never()).queryForObject(CONTEXT,String.class,tenant.toString());}
 @Test void suspensionAfterPreflightDenies(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(member("ADMIN","ACTIVE"));when(db.queryForList(MEMBERSHIP+" for share of m",tenant,subject)).thenReturn(member("ADMIN","SUSPENDED"));denied(true);verify(db,never()).queryForObject(CONTEXT,String.class,tenant.toString());}
 @Test void authorizedActionRunsOnlyAfterLockedRecheckAndContext(){when(db.queryForList(MEMBERSHIP,tenant,subject)).thenReturn(member("ADMIN","ACTIVE"));when(db.queryForList(MEMBERSHIP+" for share of m",tenant,subject)).thenReturn(member("ADMIN","ACTIVE"));when(action.get()).thenReturn("ok");assertEquals("ok",service.inTenant(tenant,subject,true,action));var order=inOrder(db,action);order.verify(db).queryForList(MEMBERSHIP,tenant,subject);order.verify(db).queryForList(LOCK,tenant);order.verify(db).queryForList(MEMBERSHIP+" for share of m",tenant,subject);order.verify(db).queryForObject(CONTEXT,String.class,tenant.toString());order.verify(action).get();}
}
