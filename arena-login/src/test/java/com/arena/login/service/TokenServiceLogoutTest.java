package com.arena.login.service;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.*;
import com.arena.login.exception.ArenaOpsException;
class TokenServiceLogoutTest {
 TokenService service(String realm){var s=new TokenService();ReflectionTestUtils.setField(s,"serverUrl","http://keycloak:8080/auth");ReflectionTestUtils.setField(s,"realm",realm);ReflectionTestUtils.setField(s,"clientId","arena-ui");return s;}
 @Test void standardRpLogoutKeepsHintServerSideAndChecksExactApprovedDestination(){
  for(String realm:new String[]{"arena-dev","arena-sit","arena"})for(String origin:new String[]{"http://192.168.0.219:4200","https://sit.arenaops.in","https://arenaops.in"}){
   var s=service(realm);var server=MockRestServiceServer.bindTo((RestTemplate)ReflectionTestUtils.getField(s,"restTemplate")).build();
   server.expect(requestTo("http://keycloak:8080/auth/realms/"+realm+"/protocol/openid-connect/logout")).andExpect(method(HttpMethod.POST)).andExpect(content().formData(new org.springframework.util.LinkedMultiValueMap<>(java.util.Map.of("id_token_hint",java.util.List.of("test-id-hint"),"client_id",java.util.List.of("arena-ui"),"post_logout_redirect_uri",java.util.List.of(origin+"/"))))).andRespond(withStatus(HttpStatus.FOUND).location(java.net.URI.create(origin+"/")));
   s.endIdentitySession("test-id-hint",origin+"/login/callback");server.verify();
  }
 }
 @Test void nativeCallbackUsesRegisteredLogoutDeepLink(){var s=service("arena-sit");var server=MockRestServiceServer.bindTo((RestTemplate)ReflectionTestUtils.getField(s,"restTemplate")).build();server.expect(requestTo("http://keycloak:8080/auth/realms/arena-sit/protocol/openid-connect/logout")).andExpect(content().string(org.hamcrest.Matchers.containsString("post_logout_redirect_uri=in.arenaops.app%3A%2F%2Fauth%2Flogout"))).andRespond(withStatus(HttpStatus.FOUND).location(java.net.URI.create("in.arenaops.app://auth/logout")));s.endIdentitySession("hint","in.arenaops.app://auth/login/callback");server.verify();}
 @Test void confirmationPageAndUnexpectedRedirectAreNotReportedAsSuccess(){for(boolean redirect:new boolean[]{false,true}){var s=service("arena-dev");var server=MockRestServiceServer.bindTo((RestTemplate)ReflectionTestUtils.getField(s,"restTemplate")).build();var expected=server.expect(requestTo("http://keycloak:8080/auth/realms/arena-dev/protocol/openid-connect/logout"));if(redirect)expected.andRespond(withStatus(HttpStatus.FOUND).location(java.net.URI.create("https://evil.invalid/")));else expected.andRespond(withSuccess("confirmation",MediaType.TEXT_HTML));assertThrows(ArenaOpsException.class,()->s.endIdentitySession("hint","https://arenaops.in/login/callback"));server.verify();}}
 @Test void missingHintAndUnsafeCallbackFailBeforeNetwork(){var s=service("arena-dev");assertThrows(ArenaOpsException.class,()->s.endIdentitySession(null,"https://arenaops.in/login/callback"));assertThrows(ArenaOpsException.class,()->s.endIdentitySession("hint","javascript:alert(1)"));}
}
