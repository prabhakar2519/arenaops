package com.arena.core.finance;
import com.arena.core.training.AcademyAuthorization;
import com.arena.core.billing.AcademyPayment;
import com.arena.core.exception.*;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;
@Service @Transactional @lombok.RequiredArgsConstructor
public class FinanceReconcile {
 private final AcademyAuthorization auth;private final FinanceService finance;private final FinanceBilling documents;
 @PersistenceContext private EntityManager em;
 public record Observation(@NotNull Long paymentId,@NotNull Long version,@NotNull @Pattern(regexp="UPI|CARD|BANK_TRANSFER") String provider,@Size(max=120) String externalReference,@Digits(integer=10,fraction=2) BigDecimal externalAmount,@NotBlank @Size(max=500) String evidence,boolean confirmedEvidence,boolean ownerSelfVerification){}
 public Object observe(Jwt jwt,Observation r,UUID key){var a=auth.operations(jwt);var old=documents.prior(a.academyId(),key,r);if(old!=null)return old;var p=em.find(AcademyPayment.class,r.paymentId(),LockModeType.PESSIMISTIC_WRITE);if(p==null||!a.academyId().equals(p.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);if(!Set.of("UPI","CARD","BANK_TRANSFER").contains(p.getMethod())||!p.getMethod().equals(r.provider()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  if(a.user().getUsername().equals(p.getRecordedBy())&&(!a.owner()||!r.ownerSelfVerification()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);if(!a.owner()&&!a.operations())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);String ref=r.externalReference()==null||r.externalReference().isBlank()?null:r.externalReference().strip().toUpperCase(Locale.ROOT);
  var record=em.createQuery("from FinanceReconciliation where academyId=:a and paymentId=:p",FinanceReconciliation.class).setParameter("a",a.academyId()).setParameter("p",p.getId()).getResultList().stream().findFirst().orElse(null);if(!Objects.equals(record==null?0L:record.getVersion(),r.version()))throw new ArenaOpsException(ErrorCode.RECORD_CHANGED);
  if(ref!=null&&em.createQuery("select count(r) from FinanceReconciliation r where academyId=:a and provider=:provider and externalReference=:ref and paymentId<>:p",Long.class).setParameter("a",a.academyId()).setParameter("provider",r.provider()).setParameter("ref",ref).setParameter("p",p.getId()).getSingleResult()>0)throw new ArenaOpsException(ErrorCode.FINANCE_DUPLICATE_REFERENCE);
  if(record==null){record=new FinanceReconciliation();record.setAcademyId(a.academyId());record.setPaymentId(p.getId());em.persist(record);}record.setProvider(r.provider());record.setExternalReference(ref);record.setExternalAmount(r.externalAmount());record.setEvidence(r.evidence());record.setReviewedBy(a.user().getId());record.setReviewedAt(LocalDateTime.now(finance.zone(a.academyId())));record.setOwnerSelfVerified(a.user().getUsername().equals(p.getRecordedBy()));record.setDifference(r.externalAmount()==null?null:p.getAmount().subtract(r.externalAmount()));String state=ref==null?"MISSING_REFERENCE":r.externalAmount()==null||!r.confirmedEvidence()?"PENDING":record.getDifference().signum()==0?"VERIFIED":"DISCREPANCY";record.setState(state);em.flush();return documents.document(a,key,"RECONCILIATION",r,Map.of("reconciliation",record,"recordedAmount",p.getAmount(),"currency",p.getCurrency()==null?finance.legacyCurrency(a.academyId()):p.getCurrency(),"paymentSettlementUnchanged",true));
 }
 public Object list(Jwt jwt,int page){var a=auth.operations(jwt);if(page<0||page>100000)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var query=em.createQuery("select p,r from AcademyPayment p left join FinanceReconciliation r on r.academyId=p.academyId and r.paymentId=p.id where p.academyId=:a and p.method in ('UPI','CARD','BANK_TRANSFER') order by case when r.state='DISCREPANCY' then 0 when r.state='VERIFIED' then 2 else 1 end,p.recordedAt desc,p.id desc",Object[].class).setParameter("a",a.academyId()).setFirstResult(page*25).setMaxResults(25);var result=new ArrayList<Map<String,Object>>();for(var row:query.getResultList()){var entry=new LinkedHashMap<String,Object>();entry.put("payment",row[0]);entry.put("reconciliation",row[1]);entry.put("status",row[1]==null?"UNREVIEWED":((FinanceReconciliation)row[1]).getState());result.add(entry);}return result;}
}
