package com.edusphere.security;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import org.mockito.ArgumentCaptor;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;
class ManagedInvitationProviderTest {
 @Test void usesProviderSubjectAndNeverForcesAliasMigration(){
  var client=mock(CognitoIdentityProviderClient.class);
  var provider=new ManagedInvitationProvider(client,"ap-south-1_demo");
  when(client.adminCreateUser(any(AdminCreateUserRequest.class))).thenReturn(AdminCreateUserResponse.builder().user(UserType.builder().attributes(AttributeType.builder().name("sub").value("created-subject").build()).build()).build());
  assertEquals("created-subject",provider.invite("demo@example.invalid"));
  var c=ArgumentCaptor.forClass(AdminCreateUserRequest.class);verify(client).adminCreateUser(c.capture());
  assertFalse(c.getValue().forceAliasCreation());assertEquals("demo@example.invalid",c.getValue().username());assertNull(c.getValue().temporaryPassword());
 }
 @Test void existingUserIsNotAdopted(){
  var client=mock(CognitoIdentityProviderClient.class);
  when(client.adminCreateUser(any(AdminCreateUserRequest.class))).thenThrow(UsernameExistsException.builder().message("exists").build());
  assertThrows(UsernameExistsException.class,()->new ManagedInvitationProvider(client,"ap-south-1_demo").invite("demo@example.invalid"));
 }
 @Test void missingSubjectFailsClosed(){
  var client=mock(CognitoIdentityProviderClient.class);
  when(client.adminCreateUser(any(AdminCreateUserRequest.class))).thenReturn(AdminCreateUserResponse.builder().user(UserType.builder().build()).build());
  assertThrows(IllegalStateException.class,()->new ManagedInvitationProvider(client,"ap-south-1_demo").invite("demo@example.invalid"));
 }
}
