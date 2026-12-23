package com.arena.core.training;

import static org.junit.jupiter.api.Assertions.*;

import com.arena.core.entity.AppUserEntity;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Operational staff: role defaults with owner overrides; managers and coaches keep their existing floor authority. */
class StaffFloorPermissionsTest {
 private AcademyAuthorization.Actor actor(String role,AcademyStaff membership){
  var user=AppUserEntity.builder().id(9L).username("staff9").customerId(1L).isActive(true).build();
  if(membership!=null)membership.setApplicationRoles(new HashSet<>(Set.of(role)));
  return new AcademyAuthorization.Actor(user,membership,Set.of(role));
 }

 @Test void newStaffGetStandardOperationsButNotSensitiveAccess(){
  var staff=actor("STAFF",new AcademyStaff());
  for(String p:Set.of("SESSION_START","SESSION_STOP","SESSION_PAUSE","FACILITY_TRANSFER","MANAGE_BOOKINGS","CUSTOMER_CHECKIN","VIEW_BILLS","COLLECT_PAYMENTS","VIEW_UNSETTLED","CUSTOMER_SEARCH","MEMBERSHIP_VERIFY"))assertTrue(staff.can(p),p);
  for(String p:Set.of("MEMBERSHIP_SELL","TEAM_COLLECTIONS","HISTORY_EXTENDED","HISTORY_EXPORT"))assertFalse(staff.can(p),p);
  assertFalse(staff.operations(),"Default staff never gain finance or owner operations authority");
 }

 @Test void ownerCustomizationReplacesDefaultsIncludingRevocations(){
  var m=new AcademyStaff();m.setOperationsCustomized(true);m.getPermissions().addAll(Set.of("SESSION_START","HISTORY_EXPORT","SCAN_ATTENDANCE"));
  var staff=actor("STAFF",m);
  assertTrue(staff.can("SESSION_START"));assertTrue(staff.can("HISTORY_EXPORT"));
  assertFalse(staff.can("COLLECT_PAYMENTS"),"Revoked default must not reappear");
  assertEquals(Set.of("HISTORY_EXPORT","SESSION_START"),m.getOperationsPermissions(),"Unrelated stored coaching keys are not floor permissions");
 }

 @Test void resetToDefaultRestoresRoleDefaults(){
  var m=new AcademyStaff();m.setOperationsCustomized(true);
  assertTrue(m.getOperationsPermissions().isEmpty());
  m.setOperationsCustomized(false);
  assertEquals(AcademyAuthorization.STAFF_DEFAULT_PERMISSIONS,m.getOperationsPermissions());
 }

 @Test void managersKeepFullFloorAuthority(){
  var m=new AcademyStaff();m.setOperationsCustomized(true);
  var manager=actor("MANAGER",m);
  for(String p:AcademyAuthorization.STAFF_PERMISSIONS)assertTrue(manager.can(p),p);
 }

 @Test void coachesNeedFacilityOperationsAndNeverGetStaffOnlyPermissions(){
  var plain=actor("COACH",new AcademyStaff());
  assertFalse(plain.can("SESSION_START"));
  var m=new AcademyStaff();m.getPermissions().add("FACILITY_OPERATIONS");
  var facilityCoach=actor("COACH",m);
  assertTrue(facilityCoach.can("SESSION_START"));assertTrue(facilityCoach.can("COLLECT_PAYMENTS"));
  assertFalse(facilityCoach.can("FACILITY_TRANSFER"));assertFalse(facilityCoach.can("CUSTOMER_SEARCH"));assertFalse(facilityCoach.can("HISTORY_EXPORT"));
 }
}
