package com.arena.login.controller;

import com.arena.login.exception.ErrorCode;
import com.arena.login.service.TokenService;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.*;
import org.springframework.mock.web.*;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TrainingConfigurationProxyTest {
 @Test void trainingConflictsKeepTheirSafeMeaningInsteadOfGenericConflict() throws Exception {
  for(var code:List.of(ErrorCode.TRAINING_SCHEDULE_CONFLICT,ErrorCode.TRAINING_SCHEDULE_INVALID,
    ErrorCode.TRAINING_COACH_INVALID,ErrorCode.TRAINING_ACTIVATION_INCOMPLETE,ErrorCode.TRAINING_ADDITIONAL_BATCH_DISABLED,ErrorCode.TRAINING_BATCH_CODE_EXISTS,ErrorCode.STUDENT_CODE_EXISTS,ErrorCode.RECORD_CHANGED,ErrorCode.CONCURRENT_UPDATE,ErrorCode.RECORD_SAVE_REJECTED,ErrorCode.REQUEST_ALREADY_USED,ErrorCode.IDENTITY_MATCH_AMBIGUOUS,ErrorCode.MEMBERSHIP_CREDITS_INSUFFICIENT,ErrorCode.FACILITY_TIME_UNAVAILABLE,ErrorCode.PRICE_CHANGED,ErrorCode.REFUND_QUOTE_CHANGED,ErrorCode.RESERVATION_CHANGED,ErrorCode.CHECKIN_ALREADY_HANDLED,ErrorCode.CHECKIN_ALREADY_PENDING,ErrorCode.DISCOUNT_ALREADY_REQUESTED,ErrorCode.DISCOUNT_REVIEW_CHANGED,ErrorCode.DISCOUNT_SELF_APPROVAL,ErrorCode.DISCOUNT_BALANCE_CHANGED,ErrorCode.BILLING_ORDER_PENDING,ErrorCode.TRAINING_ALREADY_ASSIGNED,ErrorCode.TRAINING_BATCH_FULL,ErrorCode.TRAINING_TRANSFER_OVERLAP,ErrorCode.TRAINING_MAKEUP_EXISTS,ErrorCode.TRAINING_COMPENSATION_EXISTS,ErrorCode.TRAINING_SAFETY_CAPACITY,ErrorCode.FACILITY_INACTIVE,ErrorCode.TRAINING_CAPACITY_BELOW_ENROLLMENT,ErrorCode.FACILITY_CODE_EXISTS,ErrorCode.INVITATION_ALREADY_SENT,ErrorCode.CREDENTIAL_ALREADY_REGISTERED,ErrorCode.CREDENTIAL_ALREADY_ACTIVE,ErrorCode.DEVICE_IDENTIFIER_EXISTS,ErrorCode.STUDENT_CUSTOMER_EXISTS,ErrorCode.MIGRATION_REVIEW_CHANGED,ErrorCode.TRAINING_PLAN_CHANGED,ErrorCode.MEMBERSHIP_ASSIGNMENT_MISMATCH,ErrorCode.PRICING_RULE_OVERLAP)) {
   var core=mock(RestTemplate.class);var controller=new TokenController(mock(TokenService.class),core);
   ReflectionTestUtils.setField(controller,"coreUrl","http://example.invalid");
   var request=new MockHttpServletRequest("POST","/api/academy/training/batches");
   request.setContentType("application/json");request.setContent("{}".getBytes(StandardCharsets.UTF_8));
   var session=new MockHttpSession();session.setAttribute("ACCESS_TOKEN","unit");
   session.setAttribute("LAST_PRESENCE_TOUCH",System.currentTimeMillis());
   var upstream="{\"errorCode\":\""+code.name()+"\",\"description\":\"unsafe database detail\"}";
   when(core.exchange(any(URI.class),eq(HttpMethod.POST),any(HttpEntity.class),eq(byte[].class)))
    .thenThrow(HttpClientErrorException.create(HttpStatus.valueOf(code.getStatus()),"rejected",HttpHeaders.EMPTY,upstream.getBytes(StandardCharsets.UTF_8),StandardCharsets.UTF_8));
   var response=controller.proxyRequest(request,session);
   var body=new String(response.getBody(),StandardCharsets.UTF_8);
   assertEquals(code.getStatus(),response.getStatusCode().value());
   assertTrue(body.contains(code.name()));assertTrue(body.contains(code.getDescription()));
   assertFalse(body.contains("unsafe database detail"));
  }
 }
}
