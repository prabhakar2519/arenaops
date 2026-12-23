package com.arena.core.training;

import com.arena.core.entity.*;
import com.arena.core.exception.*;
import com.arena.core.repository.*;
import com.arena.core.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.security.oauth2.jwt.Jwt;
import java.util.*;

@Service @RequiredArgsConstructor @org.springframework.transaction.annotation.Transactional(noRollbackFor=ArenaOpsException.class)
public class AcademyAuthorization {
 private final AppUserRepository users;
 private final CustomerRepository customers;
 private final AcademyStaffRepository staff;
 private final CustomerAccessService access;
 private final AdminAuthorizationService authorization;
 public record Actor(AppUserEntity user,AcademyStaff membership,Set<String> roles) {
  public Long academyId(){return user.getCustomerId();}
  public boolean owner(){return roles.contains("OWNER");}
  public boolean manager(){return owner()||roles.contains("MANAGER");}
  public boolean coach(){return roles.contains("INSTRUCTOR")||roles.contains("COACH");}
  public boolean permitted(String permission){return owner()||operations()||manager()&&!Set.of("ASSIGN_MEMBERSHIPS","RENEW_MEMBERSHIPS","COLLECT_FEES").contains(permission)||membership!=null&&membership.getPermissions().contains(permission);}
  public boolean operations(){return owner()||(roles.contains("MANAGER")&&membership!=null&&"FULL_OPERATIONS".equals(membership.getManagerAccess()));}
  /** Floor capability check shared by owners, managers, operational staff and facility-enabled coaches.
   *  Owners and managers keep full floor authority; staff use their effective (default or owner-customized) set;
   *  coaches gain the live floor subset only through FACILITY_OPERATIONS. Sport scope is checked separately. */
  public boolean can(String permission){
   if(manager())return true;
   if(membership==null)return roles.contains("STAFF")&&STAFF_DEFAULT_PERMISSIONS.contains(permission);
   if(roles.contains("STAFF")&&membership.getOperationsPermissions().contains(permission))return true;
   var stored=membership.getPermissions();
   return coach()&&(COACH_PERMISSIONS.contains(permission)&&stored.contains(permission)||stored.contains("FACILITY_OPERATIONS")&&COACH_FLOOR_PERMISSIONS.contains(permission));
  }
  /** Operational staff without manager authority: history and collection visibility are narrowed for them. */
  public boolean staffOnly(){return !manager();}
 }
 public Actor actor(Jwt jwt) {
  if(jwt==null||jwt.getSubject()==null||jwt.getSubject().isBlank()) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  AppUserEntity u=users.findByUsernameIgnoreCase(authorization.resolveUsername(jwt)).orElseThrow(()->new ArenaOpsException(ErrorCode.ACCESS_DENIED));
  if(u.getCustomerId()==null||!Boolean.TRUE.equals(u.getIsActive())) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  customers.findBillingCustomerForUpdate(u.getCustomerId()).orElseThrow(()->new ArenaOpsException(ErrorCode.ACCESS_DENIED));
  access.assertCustomerCanUseApp(u);
  if("OWNER".equals(u.getRole())) {
   Object claim=jwt.getClaim("realm_access");
   if(!(claim instanceof Map<?,?> map && map.get("roles") instanceof Collection<?> roles && roles.contains("OWNER"))) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
   if(u.getKeycloakSubject()!=null&&!u.getKeycloakSubject().equals(jwt.getSubject())) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
   return new Actor(u,null,Set.of("OWNER"));
  }
  AcademyStaff m=staff.findByAppUserId(u.getId()).orElseThrow(()->new ArenaOpsException(ErrorCode.ACCESS_DENIED));
  if(!Objects.equals(m.getAcademyId(),u.getCustomerId())||!Objects.equals(m.getKeycloakSubject(),jwt.getSubject())||!m.isActive()||!"ACTIVE".equals(m.getLoginState())) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  if(u.getKeycloakSubject()!=null&&!u.getKeycloakSubject().equals(jwt.getSubject()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  if(m.getAccessValidAfter()!=null&&(jwt.getIssuedAt()==null||jwt.getIssuedAt().isBefore(m.getAccessValidAfter().atZone(java.time.ZoneId.systemDefault()).toInstant())))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  return new Actor(u,m,Set.copyOf(m.getApplicationRoles()));
 }
 /** Owner-configurable operational staff permissions, grouped in the UI as Live Operations, Billing & Payments,
  *  Customers & Memberships and Advanced Access. Discount limits, payment corrections and refunds keep their existing
  *  controls (staff discount policy and Finance authority) instead of duplicating them here. */
 public static final Set<String> STAFF_PERMISSIONS=Set.of("SESSION_START","SESSION_STOP","SESSION_PAUSE","FACILITY_TRANSFER","MANAGE_BOOKINGS","CUSTOMER_CHECKIN","VIEW_BILLS","COLLECT_PAYMENTS","VIEW_UNSETTLED","CUSTOMER_SEARCH","MEMBERSHIP_VERIFY","MEMBERSHIP_SELL","TEAM_COLLECTIONS","HISTORY_EXTENDED","HISTORY_EXPORT");
 /** Standard operational staff defaults. Sensitive and advanced permissions stay off until granted. */
 public static final Set<String> STAFF_DEFAULT_PERMISSIONS=Set.of("SESSION_START","SESSION_STOP","SESSION_PAUSE","FACILITY_TRANSFER","MANAGE_BOOKINGS","CUSTOMER_CHECKIN","VIEW_BILLS","COLLECT_PAYMENTS","VIEW_UNSETTLED","CUSTOMER_SEARCH","MEMBERSHIP_VERIFY");
 /** Live floor subset implied by a coach's FACILITY_OPERATIONS grant (unchanged coach floor behaviour plus later collection). */
 public static final Set<String> COACH_FLOOR_PERMISSIONS=Set.of("SESSION_START","SESSION_STOP","SESSION_PAUSE","CUSTOMER_CHECKIN","VIEW_BILLS","COLLECT_PAYMENTS","VIEW_UNSETTLED");
 public Actor floor(Jwt jwt,String permission){var a=actor(jwt);if(!a.can(permission))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
 public static final Set<String> COACH_PERMISSIONS=Set.of("SCAN_ATTENDANCE","REGISTER_STUDENTS","UPDATE_STUDENTS","ASSIGN_BATCHES","TRANSFER_BATCHES","ASSIGN_MEMBERSHIPS","RENEW_MEMBERSHIPS","COLLECT_FEES","MANAGE_SCHEDULES","MANAGE_BATCHES","FACILITY_OPERATIONS","MANAGE_BOOKINGS");
 public Actor require(Jwt jwt,String permission){var a=actor(jwt);if(!a.permitted(permission))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
 public Actor manage(Jwt jwt){Actor a=actor(jwt);if(!a.manager())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
 public Actor operations(Jwt jwt){Actor a=actor(jwt);if(!a.operations())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
 public void personnel(Actor actor,AcademyStaff target,String designation,Set<String> roles){
  if(!actor.operations()||!Objects.equals(actor.academyId(),target.getAcademyId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  if(actor.owner())return;
  boolean protectedUser=target.getAppUserId()!=null&&users.findById(target.getAppUserId()).map(u->"OWNER".equals(u.getRole())).orElse(false);
  if(protectedUser||"MANAGER".equals(target.getDesignation())||target.getApplicationRoles().contains("MANAGER")||"MANAGER".equals(designation)||(roles!=null&&roles.contains("MANAGER")))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
 }
 public Actor owner(Jwt jwt){Actor a=actor(jwt);if(!a.owner())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
}
