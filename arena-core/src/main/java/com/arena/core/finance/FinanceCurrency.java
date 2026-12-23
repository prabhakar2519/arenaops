package com.arena.core.finance;
import com.arena.core.billing.*;
import jakarta.persistence.*;
import org.springframework.stereotype.Service;
/** Snapshot only new records. Never infer transaction currency from SaaS billing. */
@Service @lombok.RequiredArgsConstructor
public class FinanceCurrency {
 private final com.arena.core.repository.CustomerRepository customers;
 @PersistenceContext private EntityManager em;
 public String configured(Long academy){return FinanceService.effectiveCurrency(em.find(FinanceSettings.class,academy));}
 public void stamp(AcademyPayment payment){if(payment.getId()==null){if(payment.getCurrency()==null)payment.setCurrency(configured(payment.getAcademyId()));if("CASH".equals(payment.getMethod())&&payment.getCashCustody()==null)payment.setCashCustody("BUSINESS");}}
 public void stamp(AcademyFeeCharge charge){if(charge.getId()==null&&charge.getCurrency()==null)charge.setCurrency(configured(charge.getAcademyId()));}
 public java.time.LocalDate businessDate(Long academy){var s=em.find(FinanceSettings.class,academy);var zone=customers.findById(academy).map(c->c.getTrainingTimezone()).filter(z->z!=null&&!z.isBlank()).map(java.time.ZoneId::of).orElse(java.time.ZoneId.of("Asia/Kolkata"));var now=java.time.LocalDateTime.now(zone);return now.toLocalTime().isBefore(s==null?java.time.LocalTime.MIDNIGHT:s.getBusinessDayCutoff())?now.toLocalDate().minusDays(1):now.toLocalDate();}
 public void stamp(com.arena.core.sessions.AcademyRunningSession session){if(session.getId()==null&&session.getCurrency()==null)session.setCurrency(configured(session.getAcademyId()));}
 public void stamp(com.arena.core.play.PlayMembership membership){if(membership.getId()==null&&membership.getCurrency()==null)membership.setCurrency(configured(membership.getAcademyId()));}
}
