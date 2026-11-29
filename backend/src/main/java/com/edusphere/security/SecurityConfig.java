package com.edusphere.security;
import java.util.List;
import com.edusphere.domain.TokenRules;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;
@Configuration
public class SecurityConfig {
 @Bean SecurityFilterChain security(HttpSecurity http,@Qualifier("cors") CorsConfigurationSource corsSource) throws Exception {
  return http.csrf(c->c.disable()).cors(c->c.configurationSource(corsSource))
   .sessionManagement(c->c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
   .authorizeHttpRequests(c->c.requestMatchers("/actuator/health","/api/v1/payments/webhook/*").permitAll().anyRequest().authenticated())
   .oauth2ResourceServer(c->c.jwt(j->{})).build();
 }
 @Bean JwtDecoder decoder(@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer,
  @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri}") String jwks,
  @Value("${edusphere.audience}") String audience,
  @Value("${edusphere.identity-mode:oidc}") String mode,
  @Value("${edusphere.cognito-clients:}") String clients,
  @Value("${edusphere.cognito-scope:}") String requiredScope) {
  var allowedClients=TokenRules.clients(clients);
  if(!List.of("oidc","cognito").contains(mode)||audience.isBlank()||("cognito".equals(mode)&&(allowedClients.isEmpty()||requiredScope.isBlank())))throw new IllegalStateException("Invalid identity configuration");
  var decoder=NimbusJwtDecoder.withJwkSetUri(jwks).build();
  decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefaultWithIssuer(issuer),
    jwt -> jwt.getExpiresAt()!=null && TokenRules.allows(mode,jwt.getSubject(),jwt.getAudience(),audience,jwt.getClaimAsString("token_use"),jwt.getClaimAsString("client_id"),allowedClients,jwt.getClaimAsString("scope"),requiredScope)
      ? OAuth2TokenValidatorResult.success():OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token","Invalid access token claims",null))));
  return decoder;
 }
 @Bean CorsConfigurationSource cors(@Value("${edusphere.allowed-origin}") String origin) {
  var c=new CorsConfiguration(); c.setAllowedOrigins(List.of(origin)); c.setAllowedMethods(List.of("GET","POST","PUT","PATCH","OPTIONS"));
  c.setAllowedHeaders(List.of("Authorization","Content-Type")); var s=new UrlBasedCorsConfigurationSource(); s.registerCorsConfiguration("/api/**",c);return s;
 }
}
