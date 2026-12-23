package com.arena.core.exception;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.dao.*;
import static org.junit.jupiter.api.Assertions.*;
class ConflictMessagesTest {
 private final GlobalExceptionHandler handler=new GlobalExceptionHandler();
 private final MockHttpServletRequest request=new MockHttpServletRequest("POST","/api/academy/batches");
 @Test void knownDuplicateConstraintsHaveSpecificSafeRecoveryMessages(){
  var expected=java.util.Map.of("training_batch_academy_id_code_key",ErrorCode.TRAINING_BATCH_CODE_EXISTS,"academy_play_area_academy_id_code_key",ErrorCode.FACILITY_CODE_EXISTS,"academy_student_academy_id_student_code_key",ErrorCode.STUDENT_CODE_EXISTS,"student_person_idx",ErrorCode.STUDENT_CUSTOMER_EXISTS,"attendance_device_identifier",ErrorCode.DEVICE_IDENTIFIER_EXISTS,"ux_customer_owner_email_normalized",ErrorCode.CUSTOMER_ALREADY_EXISTS,"app_user_username_ci_unique",ErrorCode.DUPLICATE_USERNAME,"ux_billing_order_request",ErrorCode.REQUEST_ALREADY_USED);
  expected.forEach((constraint,code)->{var failure=new org.hibernate.exception.ConstraintViolationException("private SQL",new java.sql.SQLException("private SQL"),constraint);var response=handler.integrity(new DataIntegrityViolationException("private SQL",failure),request);assertEquals(409,response.getStatusCode().value());assertEquals(code,response.getBody().errorCode());assertFalse(response.getBody().description().contains("private SQL"));});
 }
 @Test void concurrentAndUnknownStorageFailuresAreNotMisrepresentedAsBusinessConflicts(){
  assertEquals(ErrorCode.CONCURRENT_UPDATE,handler.concurrentUpdate(new OptimisticLockingFailureException("private version"),request).getBody().errorCode());
  var result=handler.integrity(new DataIntegrityViolationException("private SQL"),request).getBody();assertEquals(ErrorCode.RECORD_SAVE_REJECTED,result.errorCode());assertFalse(result.description().contains("private SQL"));
 }
}
