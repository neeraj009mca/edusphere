import com.edusphere.domain.TokenRules;
import java.util.*;
public class TokenChecks {
 static int count;static void check(boolean b){if(!b)throw new AssertionError("Token check "+(count+1));count++;}
 static boolean c(String sub,List<String> aud,String use,String client,String scope){return TokenRules.allows("cognito",sub,aud,"https://api.example",use,client,Set.of("web","mobile"),scope,"https://api.example/access");}
 public static void main(String[] args){String scope="openid https://api.example/access";
 check(c("subject",List.of(),"access","web",scope));check(c("subject",List.of("https://api.example"),"access","mobile",scope));
 check(!c("subject",List.of("wrong"),"access","web",scope));check(!c("subject",List.of(),"id","web",scope));check(!c("subject",List.of(),null,"web",scope));check(!c("subject",List.of(),"access","other",scope));check(!c("subject",List.of(),"access",null,scope));check(!c("subject",List.of(),"access","web","openid"));check(!c("subject",List.of(),"access","web","https://api.example/access-extra"));check(!c("subject",List.of(),"access","web",null));check(!c("",List.of(),"access","web",scope));check(!c(null,List.of(),"access","web",scope));
 check(TokenRules.clients(" web, mobile, web ").equals(Set.of("web","mobile")));check(TokenRules.clients("").isEmpty());check(TokenRules.clients(null).isEmpty());
 check(TokenRules.allows("oidc","s",List.of("api"),"api",null,null,Set.of(),null,null));check(!TokenRules.allows("oidc","s",List.of("other"),"api",null,null,Set.of(),null,null));check(!TokenRules.allows("other","s",List.of("api"),"api",null,null,Set.of(),null,null));
 System.out.println("TokenChecks: "+count+" passed");}
}
