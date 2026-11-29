package com.edusphere.school;

import java.time.Duration;
import java.util.*;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.retry.RetryPolicy;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;
import software.amazon.awssdk.services.sesv2.SesV2Client;
import software.amazon.awssdk.services.sesv2.model.*;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;

@Service
public class NotificationDeliveryProvider {
 private static final String GENERIC="A new school notification is available. Sign in to your EduSphere workspace to view it.";
 private final CognitoIdentityProviderClient identity;
 private final SesV2Client email;
 private final SnsClient sms;
 private final String pool,sender;
 @org.springframework.beans.factory.annotation.Autowired
 public NotificationDeliveryProvider(@Value("${edusphere.notification-delivery-enabled:false}") boolean enabled,
   @Value("${edusphere.notification-email-sender:}") String sender,@Value("${edusphere.notification-sms-enabled:false}") boolean smsEnabled,
   @Value("${edusphere.identity-mode:oidc}") String mode,@Value("${edusphere.invitation-user-pool:}") String pool,
   @Value("${edusphere.invitation-region:ap-south-1}") String region,@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer){
  this.sender=sender;this.pool=pool;
  if(!enabled){identity=null;email=null;sms=null;return;}
  if(!"cognito".equals(mode)||pool.isBlank()||!issuer.equals("https://cognito-idp."+region+".amazonaws.com/"+pool))throw new IllegalStateException("Delivery requires matching managed identity");
  if(sender.isBlank()&&!smsEnabled)throw new IllegalStateException("Enable at least one configured delivery adapter");
  Region awsRegion=Region.of(region);
  identity=CognitoIdentityProviderClient.builder().region(awsRegion).httpClientBuilder(http()).overrideConfiguration(c->c.apiCallTimeout(Duration.ofSeconds(15)).apiCallAttemptTimeout(Duration.ofSeconds(10))).build();
  // A timeout during a send is uncertain, not safe to retry. Disable automatic SDK send retries.
  email=sender.isBlank()?null:SesV2Client.builder().region(awsRegion).httpClientBuilder(http()).overrideConfiguration(c->c.retryPolicy(RetryPolicy.none()).apiCallTimeout(Duration.ofSeconds(20)).apiCallAttemptTimeout(Duration.ofSeconds(15))).build();
  sms=smsEnabled?SnsClient.builder().region(awsRegion).httpClientBuilder(http()).overrideConfiguration(c->c.retryPolicy(RetryPolicy.none()).apiCallTimeout(Duration.ofSeconds(20)).apiCallAttemptTimeout(Duration.ofSeconds(15))).build():null;
 }
 NotificationDeliveryProvider(CognitoIdentityProviderClient identity,SesV2Client email,SnsClient sms,String pool,String sender){this.identity=identity;this.email=email;this.sms=sms;this.pool=pool;this.sender=sender;}
 private static UrlConnectionHttpClient.Builder http(){return UrlConnectionHttpClient.builder().connectionTimeout(Duration.ofSeconds(3)).socketTimeout(Duration.ofSeconds(10));}
 public boolean enabled(){return identity!=null;}
 public boolean supports(String channel){return switch(channel){case "EMAIL"->email!=null;case "SMS"->sms!=null;default->false;};}
 public Optional<String> verifiedContact(String subject,String channel){
  if(!supports(channel))return Optional.empty();
  AdminGetUserResponse response;
  try{response=identity.adminGetUser(AdminGetUserRequest.builder().userPoolId(pool).username(subject).build());}
  catch(UserNotFoundException e){return Optional.empty();}
  if(!Boolean.TRUE.equals(response.enabled())||response.userStatus()!=UserStatusType.CONFIRMED)return Optional.empty();
  var attrs=new HashMap<String,String>();for(var a:response.userAttributes()){if(attrs.putIfAbsent(a.name(),a.value())!=null)return Optional.empty();}
  if(!subject.equals(attrs.get("sub")))return Optional.empty();
  String field="EMAIL".equals(channel)?"email":"phone_number",value=attrs.get(field);
  if(!"true".equals(attrs.get(field+"_verified"))||value==null)return Optional.empty();
  if("EMAIL".equals(channel)){if(value.length()>254||!value.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+"))return Optional.empty();}
  else if(!value.matches("\\+[1-9][0-9]{7,14}"))return Optional.empty();
  return Optional.of(value);
 }
 public String send(String channel,String address){
  if("EMAIL".equals(channel)&&email!=null){
   var response=email.sendEmail(SendEmailRequest.builder().fromEmailAddress(sender).destination(Destination.builder().toAddresses(address).build())
     .content(EmailContent.builder().simple(Message.builder().subject(Content.builder().data("EduSphere notification").charset("UTF-8").build())
       .body(Body.builder().text(Content.builder().data(GENERIC).charset("UTF-8").build()).build()).build()).build()).build());
   return reference(response.messageId());
  }
  if("SMS".equals(channel)&&sms!=null){
   var response=sms.publish(PublishRequest.builder().phoneNumber(address).message(GENERIC).messageAttributes(Map.of("AWS.SNS.SMS.SMSType",software.amazon.awssdk.services.sns.model.MessageAttributeValue.builder().dataType("String").stringValue("Transactional").build())).build());
   return reference(response.messageId());
  }
  throw new IllegalStateException("Unsupported delivery channel");
 }
 private static String reference(String value){if(value==null||value.isBlank()||value.length()>255)throw new IllegalStateException("Uncertain provider response");return value;}
 @PreDestroy void close(){if(identity!=null)identity.close();if(email!=null)email.close();if(sms!=null)sms.close();}
}
