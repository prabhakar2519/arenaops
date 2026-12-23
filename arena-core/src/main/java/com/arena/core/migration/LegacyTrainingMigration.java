package com.arena.core.migration;
import com.arena.core.training.*;
import com.arena.core.students.*;
import com.arena.core.play.*;
import com.arena.core.billing.*;
import com.arena.core.exception.*;
import jakarta.persistence.*;
import java.util.*;
import java.time.*;
import java.math.BigDecimal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
/** Controlled legacy extension: validity is preserved; opening debt uses the existing receivables ledger. */
@Service @Transactional @lombok.RequiredArgsConstructor public class LegacyTrainingMigration    {
  private final EntityManager em;
  private final AcademyAuthorization auth;
  private final AcademyBillingService billing;
  public void apply(Jwt jwt,Long studentId,Long planId,LocalDate from,LocalDate until,String status,BigDecimal originalFee,BigDecimal balance,LocalDate cutover,String source)   {
    var a=auth.owner(jwt);
    var student=em.find(AcademyStudent.class,studentId);
    if(student==null||!a.academyId().equals(student.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);
    if(cutover==null||balance.signum()<0||balance.scale()>2||balance.precision()>12||originalFee!=null&&(originalFee.signum()<0||originalFee.scale()>2||originalFee.precision()>12))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(planId!=null)   {
      var plan=em.find(TrainingPlan.class,planId);
      if(plan==null||!a.academyId().equals(plan.getAcademyId())||from==null||until==null||until.isBefore(from)||!Set.of("ACTIVE","EXPIRED","CANCELLED").contains(status))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
      if(em.createQuery("select count(s) from AcademyStudentSport s where s.academyId=:a and s.studentId=:s and s.sportId=:p and s.status='ACTIVE'",Long.class).setParameter("a",a.academyId()).setParameter("s",studentId).setParameter("p",plan.getSportId()).getSingleResult()!=1)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
      String key=UUID.nameUUIDFromBytes(source.getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
      var previous=em.createQuery("from PlayMembership where academyId=:a and requestKey=:k",PlayMembership.class).setParameter("a",a.academyId()).setParameter("k",key).getResultList();
      if(previous.isEmpty())   {
        var member=new PlayMembership();
        member.setAcademyId(a.academyId());
        member.setStudentId(studentId);
        member.setCustomerId(student.getCustomerId());
        member.setSportId(plan.getSportId());
        member.setPlanName(plan.getName());
        member.setCustomerName(student.getFirstName()+" "+student.getLastName());
        member.setType("TRAINING");
        member.setTrainingPlanId(planId);
        member.setTrainingSessionMinutes(plan.getSessionMinutes());
        member.setTrainingSessionsPerWeek(plan.getSessionsPerWeek());
        member.setStartsOn(from);
        member.setEndsOn(until);
        member.setStatus(until.isBefore(LocalDate.now())?"EXPIRED":status);
        member.setPrice(BigDecimal.ZERO);
        member.setLegacyPrice(originalFee);
        member.setMigrationReference(source);
        member.setMigrationCutover(cutover);
        member.setRequestKey(key);
        member.setFingerprint(com.arena.core.publicclub.ClubCustomerService.hash(source));
        em.persist(member);
      }
    }
    if(balance.signum()>0&&em.createQuery("select count(c) from AcademyFeeCharge c where c.academyId=:a and c.sourceReference=:r",Long.class).setParameter("a",a.academyId()).setParameter("r",source).getSingleResult()==0)   {
      var view=billing.createCharge(jwt,new AcademyBillingContracts.ChargeRequest(studentId,null,"Opening receivable as of "+cutover,balance,cutover));
      var charge=em.find(AcademyFeeCharge.class,view.id());
      charge.setSourceType("MIGRATION_OPENING");
      charge.setSourceReference(source);
      charge.setMigrationCutover(cutover);
      charge.setCreatedAt(cutover.atStartOfDay());
    }
  }
}
