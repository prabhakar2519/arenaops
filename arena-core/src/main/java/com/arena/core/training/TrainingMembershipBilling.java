package com.arena.core.training;

import com.arena.core.play.PlayMembership;
import com.arena.core.billing.*;
import com.arena.core.students.*;
import com.arena.core.entity.CustomerEntity;
import com.arena.core.exception.*;
import com.arena.core.service.AuditService;
import com.arena.core.enums.AuditActorType;
import jakarta.persistence.*;
import java.math.*;import java.time.*;import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;

/** Extends the existing training memberships, student charges and receipt ledger. */
@Service @Transactional @lombok.RequiredArgsConstructor
public class TrainingMembershipBilling {
 @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.finance.FinanceCurrency financeCurrency;

 private final TrainingMembershipDirectory directory;
 private final EntityManager em;private final AcademyAuthorization auth;private final AuditService audit;private final com.arena.core.repository.CustomerRepository customers;
 private BigDecimal zero(BigDecimal value){return value==null?BigDecimal.ZERO:value;}
 private ZoneId zone(Long academy){return ZoneId.of(customers.findById(academy).map(CustomerEntity::getTrainingTimezone).orElse("Asia/Kolkata"));}
 private LocalDate today(Long academy){return LocalDate.now(zone(academy));}
 private LocalDateTime now(Long academy){return LocalDateTime.now(zone(academy));}
 private void event(AcademyAuthorization.Actor a,String action,Long membership,String details){audit.record("TRAINING_MEMBERSHIP_"+action,a.academyId(),AuditActorType.CUSTOMER,a.user().getUsername(),null,details,null,"membership="+membership);}
 public void configure(TrainingPlan p,TrainingAcademyContracts.Plan r){
  if(r.planKind()==null)return; // Existing API clients retain their explicit day-based plans.
  if(!Set.of("DURATION","SESSION").contains(r.planKind()))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PLAN_INVALID);
  if(r.validityUnit()!=null&&!Set.of("MONTHS","DAYS").contains(r.validityUnit()))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PLAN_INVALID);
  String billing=Objects.requireNonNullElse(r.billingMode(),"ROLLING"),scope=Objects.requireNonNullElse(r.eligibilityScope(),"SPORT");
  if(!Set.of("ROLLING","CALENDAR").contains(billing)||!Set.of("SPORT","LEVEL","BATCH").contains(scope))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PLAN_INVALID);
  if("DAYS".equals(r.validityUnit())&&"CALENDAR".equals(billing))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PLAN_INVALID);
  if("SESSION".equals(r.planKind())&&(r.sessionCredits()==null||r.sessionCredits()<1||!"ROLLING".equals(billing)))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PLAN_INVALID);
  if("LEVEL".equals(scope)&&(r.trainingLevel()==null||r.trainingLevel().isBlank())||"BATCH".equals(scope)&&(r.eligibleBatchIds()==null||r.eligibleBatchIds().isEmpty()))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PLAN_INVALID);
  for(Long id:r.eligibleBatchIds()==null?Set.<Long>of():r.eligibleBatchIds()){var b=em.find(TrainingBatch.class,id);if(b==null||!p.getAcademyId().equals(b.getAcademyId())||!p.getSportId().equals(b.getSportId())||!"ACTIVE".equals(b.getStatus()))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_BATCH_NOT_ELIGIBLE);}
  p.setDeductionMode(Objects.requireNonNullElse(r.deductionMode(),"CONFIRMED_PARTICIPATION"));p.setPlanKind(r.planKind());p.setDurationMonths("DURATION".equals(r.planKind())&&!"DAYS".equals(r.validityUnit())?Objects.requireNonNullElse(r.durationMonths(),1):null);p.setSessionCredits("SESSION".equals(r.planKind())?r.sessionCredits():null);
  p.setBillingMode(billing);p.setEligibilityScope(scope);p.setTrainingLevel("LEVEL".equals(scope)?r.trainingLevel().strip():null);p.setEligibleBatches("BATCH".equals(scope)?TrainingMembershipRules.batchIds(r.eligibleBatchIds()):null);
  p.setAdmissionFee(zero(r.admissionFee()));p.setActivationPercent(r.activationPercent()==null?new BigDecimal("100"):r.activationPercent());
 }
 private TrainingPlan plan(Long academy,Long id){var p=em.find(TrainingPlan.class,id);if(p==null||!academy.equals(p.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);return p;}
 public PlayMembership previous(Long academy,TrainingAcademyContracts.Assignment r,boolean renewal,TrainingPlan plan){
  if(!renewal&&r.renewalOf()==null)return null;
  PlayMembership m;
  if(r.renewalOf()!=null){m=em.find(PlayMembership.class,r.renewalOf());if(m==null||!academy.equals(m.getAcademyId())||!r.studentId().equals(m.getStudentId())||!plan.getSportId().equals(m.getSportId())||!"TRAINING".equals(m.getType()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);}
  else m=em.createQuery("from PlayMembership where academyId=:a and studentId=:s and sportId=:p and type='TRAINING' order by endsOn desc,id desc",PlayMembership.class).setParameter("a",academy).setParameter("s",r.studentId()).setParameter("p",plan.getSportId()).setMaxResults(1).getResultStream().findFirst().orElseThrow(()->new ArenaOpsException(ErrorCode.INVALID_STATE));
  if(r.startsOn().isBefore(m.getEndsOn().plusDays(1)))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PERIOD_OVERLAP);
  if(em.createQuery("select count(m) from PlayMembership m where m.academyId=:a and m.renewalOf=:id",Long.class).setParameter("a",academy).setParameter("id",m.getId()).getSingleResult()>0)throw new ArenaOpsException(ErrorCode.MEMBERSHIP_RENEWAL_EXISTS);
  return m;
 }
 public BigDecimal admissionFee(TrainingPlan p,Long student){
  if(zero(p.getAdmissionFee()).signum()==0)return BigDecimal.ZERO;
  return em.createQuery("select count(c) from AcademyFeeCharge c where c.academyId=:a and c.sourceType='TRAINING_MEMBERSHIP' and c.sourceReference=:r",Long.class).setParameter("a",p.getAcademyId()).setParameter("r",admissionReference(p.getId(),student)).getSingleResult()>0?BigDecimal.ZERO:p.getAdmissionFee();
 }
 private String admissionReference(Long plan,Long student){return "ADMISSION:PLAN:"+plan+":STUDENT:"+student;}
 public Map<String,Object> quote(Jwt jwt,TrainingAcademyContracts.Assignment r){
  var a=auth.operations(jwt);var p=plan(a.academyId(),r.planId());var student=em.find(AcademyStudent.class,r.studentId());
  if(student==null||!a.academyId().equals(student.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);
  if(!p.isActive()||!"ACTIVE".equals(student.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
  if(r.planVersion()!=null&&!Objects.equals(p.getVersion(),r.planVersion()))throw new ArenaOpsException(ErrorCode.TRAINING_PLAN_CHANGED);
  var old=previous(a.academyId(),r,r.renewalOf()!=null,p);var term=TrainingMembershipRules.term(p,r.startsOn(),old);var admission=admissionFee(p,student.getId());var total=term.tuition().add(admission);var threshold=total.multiply(p.getActivationPercent()==null?new BigDecimal("100"):p.getActivationPercent()).divide(new BigDecimal("100"),2,RoundingMode.UP);
  return Map.of("startsOn",term.startsOn(),"endsOn",term.endsOn(),"tuition",term.tuition(),"admissionFee",admission,"total",total,"activationAmount",threshold,"planVersion",p.getVersion(),"billingMode",Objects.requireNonNullElse(p.getBillingMode(),"ROLLING"));
 }
 public void validatePurchase(TrainingPlan p,TrainingAcademyContracts.Assignment r,PlayMembership previous){
  if(r.planVersion()!=null&&!Objects.equals(p.getVersion(),r.planVersion()))throw new ArenaOpsException(ErrorCode.TRAINING_PLAN_CHANGED);
  var term=TrainingMembershipRules.term(p,r.startsOn(),previous);
  if(em.createQuery("select count(m) from PlayMembership m where m.academyId=:a and m.studentId=:s and m.trainingPlanId=:p and m.status not in ('CANCELLED','EXPIRED') and m.startsOn<=:t and m.endsOn>=:f",Long.class).setParameter("a",p.getAcademyId()).setParameter("s",r.studentId()).setParameter("p",p.getId()).setParameter("t",term.endsOn()).setParameter("f",term.startsOn()).getSingleResult()>0)throw new ArenaOpsException(ErrorCode.MEMBERSHIP_PERIOD_OVERLAP);
 }
 public void snapshot(AcademyAuthorization.Actor a,PlayMembership m,TrainingPlan p,TrainingMembershipRules.Term term,BigDecimal admission,PlayMembership previous){
  if(m.getTrainingPlanKind()!=null)return;
  m.setTrainingDeductionMode(Objects.requireNonNullElse(p.getDeductionMode(),"CONFIRMED_PARTICIPATION"));m.setTrainingPlanKind(Objects.requireNonNullElse(p.getPlanKind(),"DURATION"));m.setTrainingDurationMonths(p.getDurationMonths());m.setTrainingSessionCredits(p.getSessionCredits());m.setTrainingBillingMode(Objects.requireNonNullElse(p.getBillingMode(),"ROLLING"));m.setTrainingEligibilityScope(Objects.requireNonNullElse(p.getEligibilityScope(),"SPORT"));m.setTrainingLevel(p.getTrainingLevel());m.setTrainingEligibleBatches(p.getEligibleBatches());m.setTrainingBasePrice(term.tuition());m.setTrainingAdmissionFee(admission);m.setTrainingActivationPercent(p.getActivationPercent()==null?new BigDecimal("100"):p.getActivationPercent());m.setTrainingBillingAnchor(term.anchor());m.setTrainingCycleIndex(term.cycle());m.setRenewalOf(previous==null?null:previous.getId());
  if(m.getPrice().signum()>0&&m.getTrainingActivationPercent().signum()>0)m.setStatus("PENDING_PAYMENT");else m.setTrainingActivatedAt(now(a.academyId()));
  if(term.tuition().signum()>0)line(m,"Training membership · "+p.getName(),term.tuition(),"MEMBERSHIP:"+m.getId()+":TUITION",a.user().getUsername());
  if(admission.signum()>0)line(m,"Admission fee · "+p.getName(),admission,admissionReference(p.getId(),m.getStudentId()),a.user().getUsername());
  event(a,"ASSIGNED",m.getId(),"term="+m.getStartsOn()+"/"+m.getEndsOn()+";total="+m.getPrice()+";status="+m.getStatus());
 }
 private void line(PlayMembership m,String label,BigDecimal amount,String reference,String actor){var c=new AcademyFeeCharge();c.setAcademyId(m.getAcademyId());c.setStudentId(m.getStudentId());c.setMembershipId(m.getId());c.setDescription(label.length()>160?label.substring(0,160):label);c.setAmount(amount);c.setDueDate(m.getStartsOn());c.setCreatedBy(actor);c.setSourceType("TRAINING_MEMBERSHIP");c.setSourceReference(reference);if(financeCurrency!=null)financeCurrency.stamp(c);em.persist(c);}
 public BigDecimal paid(PlayMembership m){return em.createQuery("select coalesce(sum(p.amount),0) from AcademyPayment p where p.academyId=:a and p.reference like :r",BigDecimal.class).setParameter("a",m.getAcademyId()).setParameter("r","MEMBERSHIP:"+m.getId()+":%").getSingleResult().add(Objects.requireNonNullElse(m.getCreditApplied(),BigDecimal.ZERO));}
 public void allocatePayment(AcademyAuthorization.Actor a,PlayMembership m,AcademyPayment payment){
  if(m.getTrainingPlanKind()==null)return;payment.setStudentId(m.getStudentId());payment.setCustomerId(m.getCustomerId());
  var remaining=payment.getAmount();for(var c:em.createQuery("from AcademyFeeCharge where academyId=:a and membershipId=:m order by id",AcademyFeeCharge.class).setParameter("a",a.academyId()).setParameter("m",m.getId()).getResultList()){
   var balance=c.getPayableAmount().subtract(collected(c));var amount=remaining.min(balance);if(amount.signum()<=0)continue;var allocation=new AcademyPaymentAllocation();allocation.setAcademyId(a.academyId());allocation.setPaymentId(payment.getId());allocation.setChargeId(c.getId());allocation.setAmount(amount);em.persist(allocation);remaining=remaining.subtract(amount);
  }
  if(remaining.signum()!=0)throw new ArenaOpsException(ErrorCode.INVALID_STATE);activateOnPayment(a,m);
 }
 public void activateOnPayment(AcademyAuthorization.Actor a,PlayMembership m){if(m.getTrainingPlanKind()==null||!"PENDING_PAYMENT".equals(m.getStatus()))return;var required=m.getPayablePrice().multiply(m.getTrainingActivationPercent()).divide(new BigDecimal("100"),2,RoundingMode.UP);if(paid(m).compareTo(required)>=0){m.setStatus("ACTIVE");m.setTrainingActivatedAt(now(a.academyId()));event(a,"ACTIVATED_ON_PAYMENT",m.getId(),"paid="+paid(m)+";required="+required);}}
 public PlayMembership invoiceMembership(AcademyAuthorization.Actor a,AcademyFeeCharge c){if(c.getMembershipId()==null)return null;var m=em.find(PlayMembership.class,c.getMembershipId(),LockModeType.PESSIMISTIC_WRITE);if(m==null||!a.academyId().equals(m.getAcademyId())||!a.permitted("COLLECT_FEES"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return m;}
 private BigDecimal collected(AcademyFeeCharge c){return em.createQuery("select coalesce(sum(a.amount),0) from AcademyPaymentAllocation a where a.academyId=:a and a.chargeId=:c",BigDecimal.class).setParameter("a",c.getAcademyId()).setParameter("c",c.getId()).getSingleResult();}
 public int remaining(PlayMembership m){if(m.getTrainingSessionCredits()==null)return 0;return m.getTrainingSessionCredits()+em.createQuery("select coalesce(sum(c.delta),0) from TrainingSessionCredit c where c.academyId=:a and c.membershipId=:m",Long.class).setParameter("a",m.getAcademyId()).setParameter("m",m.getId()).getSingleResult().intValue();}
 public void reconcile(AcademyAuthorization.Actor a,AcademyAttendance row,TrainingSession s,AcademyEnrollment enrollment){
  if(!a.academyId().equals(row.getAcademyId())||!a.academyId().equals(s.getAcademyId())||!s.getId().equals(row.getSessionId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  if(row.getId()==null)return;
  var entries=em.createQuery("from TrainingSessionCredit where academyId=:a and attendanceId=:id order by revision",TrainingSessionCredit.class).setParameter("a",a.academyId()).setParameter("id",row.getId()).getResultList();int applied=-entries.stream().mapToInt(TrainingSessionCredit::getDelta).sum();
  boolean shouldCount=row.getConfirmedAt()!=null&&!"system:auto".equals(row.getConfirmedBy())&&!row.isSimulated()&&!"CANCELLED".equals(s.getStatus())&&Set.of("PRESENT","LATE").contains(row.getStatus());
  if(!shouldCount&&applied==0)return;
  PlayMembership m=entries.isEmpty()?null:em.find(PlayMembership.class,entries.get(0).getMembershipId());
  if(m==null&&shouldCount){var b=em.find(TrainingBatch.class,s.getBatchId());var candidates=em.createQuery("from PlayMembership where academyId=:a and studentId=:p and sportId=:sport and type='TRAINING' order by endsOn,id",PlayMembership.class).setParameter("a",a.academyId()).setParameter("p",row.getStudentId()).setParameter("sport",b.getSportId()).getResultList();m=candidates.stream().filter(v->"SESSION".equals(v.getTrainingPlanKind())&&"ACTIVE".equals(v.getStatus())&&!s.getSessionDate().isBefore(v.getStartsOn())&&!s.getSessionDate().isAfter(v.getEndsOn())).filter(v->TrainingMembershipRules.coversMembership(v,enrollment.getMembershipId(),candidates)).filter(v->TrainingMembershipRules.eligible(v,b)&&remaining(v)>0).findFirst().orElse(null);}
  if(m!=null&&"CONFIRMED_PRESENT".equals(m.getTrainingDeductionMode())&&"LATE".equals(row.getStatus()))shouldCount=false;
  if(m==null||shouldCount&&applied==1||shouldCount&&remaining(m)<1||!shouldCount&&applied==0)return;
  int delta=shouldCount?-1:1;var credit=new TrainingSessionCredit();credit.setAcademyId(a.academyId());credit.setMembershipId(m.getId());credit.setStudentId(row.getStudentId());credit.setSessionId(s.getId());credit.setAttendanceId(row.getId());credit.setRevision(entries.size()+1);credit.setDelta(delta);credit.setBalanceAfter(remaining(m)+delta);credit.setReason(shouldCount?"Confirmed participation":"Attendance correction or academy cancellation");credit.setRecordedBy(a.user().getUsername());credit.setRecordedAt(now(a.academyId()));em.persist(credit);event(a,"SESSION_CREDIT",m.getId(),"attendance="+row.getId()+";delta="+delta+";balance="+credit.getBalanceAfter());
 }
 public void cancelled(AcademyAuthorization.Actor a,TrainingSession s){for(var row:em.createQuery("from AcademyAttendance where academyId=:a and sessionId=:s",AcademyAttendance.class).setParameter("a",a.academyId()).setParameter("s",s.getId()).getResultList())reconcile(a,row,s,em.find(AcademyEnrollment.class,row.getEnrollmentId()));}
 public Map<String,Object> workspace(Jwt jwt){return workspace(jwt,true);}
 public Map<String,Object> workspace(Jwt jwt,boolean includeMemberships){var a=auth.operations(jwt);var members=includeMemberships?em.createQuery("from PlayMembership where academyId=:a and type='TRAINING' order by id desc",PlayMembership.class).setParameter("a",a.academyId()).setMaxResults(500).getResultList():List.<PlayMembership>of();return Map.of("memberships",members.stream().map(this::view).toList(),"today",today(a.academyId()),"canManage",true,"summary",directory.summary(a.academyId(),today(a.academyId())));}
 private Map<String,Object> view(PlayMembership m){var paid=paid(m);var row=new LinkedHashMap<String,Object>();row.put("membership",m);var student=m.getStudentId()==null?null:em.find(AcademyStudent.class,m.getStudentId());row.put("studentCode",student==null?"":student.getStudentCode());row.put("validityStatus",today(m.getAcademyId()).isBefore(m.getStartsOn())?"NOT_STARTED":today(m.getAcademyId()).isAfter(m.getEndsOn())?"EXPIRED":"VALID");row.put("paid",paid);row.put("outstanding",m.getPayablePrice().subtract(paid).max(BigDecimal.ZERO));row.put("paymentStatus",paid.compareTo(m.getPayablePrice())>=0?"PAID":paid.signum()>0?"PARTIAL":"UNPAID");row.put("sessionsRemaining",remaining(m));return row;}
 public Map<String,Object> history(Jwt jwt,Long id){var a=auth.operations(jwt);var m=scoped(a,id);return Map.of("summary",view(m),"charges",em.createQuery("from AcademyFeeCharge where academyId=:a and membershipId=:m order by id",AcademyFeeCharge.class).setParameter("a",a.academyId()).setParameter("m",id).getResultList(),"payments",em.createQuery("from AcademyPayment where academyId=:a and reference like :r order by recordedAt,id",AcademyPayment.class).setParameter("a",a.academyId()).setParameter("r","MEMBERSHIP:"+id+":%").getResultList(),"credits",em.createQuery("from TrainingSessionCredit where academyId=:a and membershipId=:m order by id",TrainingSessionCredit.class).setParameter("a",a.academyId()).setParameter("m",id).getResultList());}
 private PlayMembership scoped(AcademyAuthorization.Actor a,Long id){var m=em.find(PlayMembership.class,id,LockModeType.PESSIMISTIC_WRITE);if(m==null||!a.academyId().equals(m.getAcademyId())||!"TRAINING".equals(m.getType()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);return m;}
 public Object activateException(Jwt jwt,Long id,TrainingAcademyContracts.Activation r){var a=auth.operations(jwt);var m=scoped(a,id);if(!Objects.equals(m.getVersion(),r.version()))throw new ArenaOpsException(ErrorCode.RECORD_CHANGED);if(m.getTrainingPlanKind()==null||!"PENDING_PAYMENT".equals(m.getStatus())||r.reason()==null||r.reason().isBlank())throw new ArenaOpsException(ErrorCode.INVALID_STATE);m.setStatus("ACTIVE");m.setTrainingActivatedAt(now(a.academyId()));m.setActivationOverrideBy(a.user().getUsername());m.setActivationOverrideReason(r.reason().strip());m.setActivationOverrideAt(now(a.academyId()));event(a,"ACTIVATION_EXCEPTION",id,r.reason().strip());return view(m);}
}
