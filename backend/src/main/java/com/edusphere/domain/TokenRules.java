package com.edusphere.domain;
import java.util.*;
/** Claims policy only; cryptographic signature, issuer and timestamps must be validated separately. */
public final class TokenRules {
 private TokenRules(){}
 public static boolean allows(String mode, String subject, List<String> audience, String expectedAudience, String tokenUse, String clientId, Set<String> clients, String scope, String requiredScope){
  if(subject==null||subject.isBlank())return false;
  if("oidc".equals(mode))return expectedAudience!=null&&!expectedAudience.isBlank()&&audience!=null&&audience.contains(expectedAudience);
  if(!"cognito".equals(mode)||!"access".equals(tokenUse)||clientId==null||!clients.contains(clientId)||requiredScope==null||requiredScope.isBlank()||scope==null)return false;
  if(audience!=null&&!audience.isEmpty()&&!audience.contains(expectedAudience))return false;
  return Arrays.asList(scope.split("\\s+")).contains(requiredScope);
 }
 public static Set<String> clients(String csv){if(csv==null||csv.isBlank())return Set.of();var result=new HashSet<String>();for(String c:csv.split(",")){String v=c.trim();if(!v.isEmpty())result.add(v);}return Set.copyOf(result);}
}
