package com.edusphere.school;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import org.mockito.ArgumentCaptor;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;
import software.amazon.awssdk.services.sesv2.SesV2Client;
import software.amazon.awssdk.services.sesv2.model.*;
class NotificationDeliveryProviderTest {
 private final CognitoIdentityProviderClient identity=mock(CognitoIdentityProviderClient.class);
 private final SesV2Client ses=mock(SesV2Client.class);
 private final NotificationDeliveryProvider p=new NotificationDeliveryProvider(identity,ses,null,"pool","sender@example.invalid");
 private void identity(String subject,String verified){
  when(identity.adminGetUser(any(AdminGetUserRequest.class))).thenReturn(AdminGetUserResponse.builder().enabled(true).userStatus(UserStatusType.CONFIRMED).userAttributes(
   AttributeType.builder().name("sub").value(subject).build(),AttributeType.builder().name("email").value("recipient@example.invalid").build(),AttributeType.builder().name("email_verified").value(verified).build()).build());
 }
 @Test void verifiedContactMustMatchSubject(){identity("other","true");assertTrue(p.verifiedContact("subject","EMAIL").isEmpty());identity("subject","false");assertTrue(p.verifiedContact("subject","EMAIL").isEmpty());identity("subject","true");assertEquals("recipient@example.invalid",p.verifiedContact("subject","EMAIL").orElseThrow());}
 @Test void unsupportedChannelsDoNotResolveIdentity(){assertTrue(p.verifiedContact("subject","PUSH").isEmpty());assertTrue(p.verifiedContact("subject","SMS").isEmpty());verifyNoInteractions(identity);}
 @Test void sendsGenericMessageOnly(){when(ses.sendEmail(any(SendEmailRequest.class))).thenReturn(SendEmailResponse.builder().messageId("receipt").build());assertEquals("receipt",p.send("EMAIL","recipient@example.invalid"));var c=ArgumentCaptor.forClass(SendEmailRequest.class);verify(ses).sendEmail(c.capture());assertEquals("recipient@example.invalid",c.getValue().destination().toAddresses().getFirst());assertEquals("EduSphere notification",c.getValue().content().simple().subject().data());assertFalse(c.getValue().content().simple().body().text().data().contains("recipient@example.invalid"));}
}
