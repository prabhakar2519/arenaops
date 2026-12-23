package com.arena.core.finance;
import com.arena.core.training.AcademyAuthorization;
import com.arena.core.exception.*;
import com.arena.core.billing.AcademyPayment;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;
@Service @Transactional @lombok.RequiredArgsConstructor
public class FinanceRecovery {
 private final AcademyAuthorization auth;private final FinanceQueries queries;private final FinanceService finance;private final FinanceBilling documents;
 @PersistenceContext private EntityManager em;
 public record Promise(@NotNull @Pattern(regexp="CHARGE|MEMBERSHIP|SESSION") String kind,@NotNull Long sourceId,@NotNull @DecimalMin("0.01") @Digits(integer=10,fraction=2) BigDecimal amount,@NotNull LocalDate promisedOn,@NotBlank @Size(max=500) String notes,Long replaces){}
 public Object record(Jwt jwt,Promise r,UUID key){var a=auth.operations(jwt);var old=documents.prior(a.academyId(),key,r);if(old!=null)return old;var source=queries.obligation(a.academyId(),finance.legacyCurrency(a.academyId()),r.kind(),r.sourceId());if(r.amount().compareTo(new BigDecimal(source.get("outstanding").toString()))>0||r.promisedOn().isBefore(finance.businessDate(a.academyId())))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  if(r.replaces()!=null){var previous=em.find(FinancePromise.class,r.replaces(),LockModeType.PESSIMISTIC_WRITE);if(previous==null||!a.academyId().equals(previous.getAcademyId())||!r.kind().equals(previous.getSourceKind())||!r.sourceId().equals(previous.getSourceId())||!"PENDING".equals(previous.getState()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);previous.setState("RESCHEDULED");}
  var p=new FinancePromise();p.setAcademyId(a.academyId());p.setSourceKind(r.kind());p.setSourceId(r.sourceId());p.setAmount(r.amount());p.setPaidAtRecording(new BigDecimal(source.get("paid").toString()));p.setPromisedOn(r.promisedOn());p.setNotes(r.notes());p.setReplaces(r.replaces());p.setRecordedBy(a.user().getUsername());p.setRecordedAt(LocalDateTime.now(finance.zone(a.academyId())));em.persist(p);em.flush();return documents.document(a,key,"PROMISE",r,Map.of("promiseId",p.getId(),"source",source,"amount",r.amount(),"promisedOn",r.promisedOn(),"notes",r.notes()));
 }
 public Object list(Jwt jwt,int page){var a=auth.operations(jwt);if(page<0||page>100000)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var records=em.createQuery("from FinancePromise where academyId=:a order by promisedOn,id",FinancePromise.class).setParameter("a",a.academyId()).setFirstResult(page*25).setMaxResults(25).getResultList();var result=new ArrayList<Map<String,Object>>();for(var p:records){var source=queries.obligation(a.academyId(),finance.legacyCurrency(a.academyId()),p.getSourceKind(),p.getSourceId());var fulfilled=new BigDecimal(source.get("paid").toString()).subtract(p.getPaidAtRecording()).max(BigDecimal.ZERO).min(p.getAmount());String state=!"PENDING".equals(p.getState())?p.getState():fulfilled.compareTo(p.getAmount())>=0?"FULFILLED":p.getPromisedOn().isBefore(finance.businessDate(a.academyId()))?"BROKEN":fulfilled.signum()>0?"PARTIALLY_FULFILLED":"PENDING";result.add(Map.of("promise",p,"source",source,"fulfilled",fulfilled,"status",state,"reminderStatus","NOT_TRACKED"));}return result;}
 public Object detail(Jwt jwt,String kind,Long id){var a=auth.operations(jwt);var source=queries.obligation(a.academyId(),finance.legacyCurrency(a.academyId()),kind,id);String hql=switch(kind){case "CHARGE"->"select p from AcademyPayment p,AcademyPaymentAllocation x where p.academyId=:a and x.academyId=p.academyId and x.paymentId=p.id and x.chargeId=:id order by p.id";case "MEMBERSHIP"->"from AcademyPayment p where p.academyId=:a and p.reference like :ref order by p.id";case "SESSION"->"from AcademyPayment p where p.academyId=:a and p.sessionId=:id order by p.id";default->throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);};var q=em.createQuery(hql,AcademyPayment.class).setParameter("a",a.academyId());if("MEMBERSHIP".equals(kind))q.setParameter("ref","MEMBERSHIP:"+id+":%");else q.setParameter("id",id);return Map.of("obligation",source,"payments",q.setMaxResults(200).getResultList(),"paymentLimit",200,"historicalReceiptNote","Recorded payment details preserve saved timestamps and actors. Missing historical receipts are not reconstructed.");}
}
