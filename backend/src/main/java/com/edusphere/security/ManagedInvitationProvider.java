package com.edusphere.security;
import java.time.Duration;
import java.util.*;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;

@Service
public class ManagedInvitationProvider {
 private final CognitoIdentityProviderClient client;
 private final String pool;
 @org.springframework.beans.factory.annotation.Autowired
 public ManagedInvitationProvider(@Value("${edusphere.identity-mode:oidc}") String mode,@Value("${edusphere.invitation-user-pool:}") String pool,@Value("${edusphere.invitation-region:ap-south-1}") String region,@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer){
  this.pool=pool;
  if(pool.isBlank()){client=null;return;}
  if(!"cognito".equals(mode)||!pool.matches("[a-z0-9-]+_[A-Za-z0-9]+")||!issuer.equals("https://cognito-idp."+region+".amazonaws.com/"+pool))throw new IllegalStateException("Invitation pool must match configured Cognito issuer");
  client=CognitoIdentityProviderClient.builder().region(Region.of(region)).httpClientBuilder(UrlConnectionHttpClient.builder().connectionTimeout(Duration.ofSeconds(5)).socketTimeout(Duration.ofSeconds(15))).overrideConfiguration(c->c.retryPolicy(software.amazon.awssdk.core.retry.RetryPolicy.none()).apiCallTimeout(Duration.ofSeconds(30)).apiCallAttemptTimeout(Duration.ofSeconds(20))).build();
 }
 ManagedInvitationProvider(CognitoIdentityProviderClient client,String pool){this.client=client;this.pool=pool;}
 public boolean enabled(){return client!=null;}
 public String invite(String email){
  if(!enabled())throw new IllegalStateException("Invitations disabled");
  var response=client.adminCreateUser(AdminCreateUserRequest.builder().userPoolId(pool).username(email)
   .userAttributes(AttributeType.builder().name("email").value(email).build())
   .desiredDeliveryMediums(DeliveryMediumType.EMAIL).forceAliasCreation(false).build());
  if(response.user()==null)throw new IllegalStateException("Missing created user");
  // Never adopt an existing user based on an email string. UsernameExists propagates for review.
  var subs=response.user().attributes().stream().filter(a->"sub".equals(a.name())).map(AttributeType::value).toList();
  if(subs.size()!=1||subs.getFirst()==null||subs.getFirst().isBlank()||subs.getFirst().length()>255)throw new IllegalStateException("Missing subject");
  return subs.getFirst();
 }
 @PreDestroy void close(){if(client!=null)client.close();}
}
