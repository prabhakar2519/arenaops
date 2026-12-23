package com.arena.core.play;
import static com.arena.core.play.PlayContracts.*;
import com.arena.core.sessions.*;
import com.arena.core.training.*;
import com.arena.core.exception.*;
import com.arena.core.publicclub.ClubPublicSite;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.*;
import java.time.*;
import java.math.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional @lombok.RequiredArgsConstructor
public class PlayEngine {
 @PersistenceContext private EntityManager em;
 private final ObjectMapper json;
 public PlayPolicy policy(Long academy,Long sport){
  var p=em.find(PlayPolicy.class,sport);
  if(p!=null){if(!academy.equals(p.getAcademyId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return p;}
  p=new PlayPolicy();p.setAcademyId(academy);p.setSportId(sport);p.setVersion(0L);
  var site=em.find(ClubPublicSite.class,academy);if(site!=null&&site.getOpensAt()!=null&&site.getClosesAt()!=null){p.setOpensAt(site.getOpensAt());p.setClosesAt(site.getClosesAt());}
  return p;
 }
 public List<PlayRateRule> rules(Long academy,Long sport){return em.createQuery("from PlayRateRule where academyId=:a and sportId=:s and active=true order by id",PlayRateRule.class).setParameter("a",academy).setParameter("s",sport).getResultList();}
 public static Set<Integer> days(String text){var d=new TreeSet<Integer>();for(String v:text.split(","))d.add(Integer.valueOf(v));return d;}
 public static String days(Set<Integer> days){if(days==null||days.isEmpty()||days.stream().anyMatch(d->d==null||d<1||d>7))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);return days.stream().sorted().map(Object::toString).collect(java.util.stream.Collectors.joining(","));}
 public Snapshot snapshot(AcademyPlayArea facility){return new Snapshot(facility.getHourlyRate(),rules(facility.getAcademyId(),facility.getSportId()).stream().filter(r->r.getFacilityId()==null||r.getFacilityId().equals(facility.getId())).map(r->new Rate(r.getFacilityId(),days(r.getWeekdays()),r.getStartsAt(),r.getEndsAt(),r.getHourlyRate())).toList());}
 public void grid(Long academy,Long sport,LocalDateTime start,LocalDateTime end){
  var p=policy(academy,sport);
  if(start==null||end==null||!end.isAfter(start)||!end.toLocalDate().equals(start.toLocalDate())||start.toLocalTime().isBefore(p.getOpensAt())||end.toLocalTime().isAfter(p.getClosesAt())||start.getSecond()!=0||start.getNano()!=0||end.getSecond()!=0||end.getNano()!=0||(Duration.between(p.getOpensAt(),start.toLocalTime()).toMinutes()%p.getSlotMinutes())!=0||Duration.between(start,end).toMinutes()%p.getSlotMinutes()!=0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
 }
 public void capture(AcademyRunningSession session,AcademyPlayArea facility,LocalDateTime start,LocalDateTime end){
  try{session.setPricingSnapshot(json.writeValueAsString(snapshot(facility)));}catch(Exception e){throw new IllegalStateException(e);}
  session.setSessionType(end==null?"OPEN":"FIXED");
  if(end!=null)session.setAgreedAmount(PlayPricing.price(read(session),start,end).amount());
  var p=policy(session.getAcademyId(),session.getSportId());session.setOvertimeGraceMinutes(p.getGraceMinutes());session.setOvertimeMode(p.getOvertimeMode());session.setOvertimeBlockMinutes(p.getBlockMinutes());
 }
 public Snapshot read(AcademyRunningSession s){try{return json.readValue(s.getPricingSnapshot(),Snapshot.class);}catch(Exception e){throw new IllegalStateException("Invalid saved pricing snapshot",e);}}
 public Billing billing(AcademyRunningSession s,LocalDateTime end,long seconds){
  if(s.getPricingSnapshot()==null)return null;
  if("FIXED".equals(s.getSessionType())){
   var planned=s.getPlannedEndAt()==null?s.getReservedEnd():s.getPlannedEndAt();
   var normal=PlayPricing.fixed(read(s),s.getAgreedAmount(),planned,end,s.getOvertimeGraceMinutes(),s.getOvertimeMode(),s.getOvertimeBlockMinutes());
   if(usage(s).isEmpty()||normal.overtimeMinutes()==0||"NONE".equals(s.getOvertimeMode()))return normal;
   long minutes=normal.overtimeMinutes();if("BLOCK".equals(s.getOvertimeMode()))minutes=((minutes+s.getOvertimeBlockMinutes()-1)/s.getOvertimeBlockMinutes())*s.getOvertimeBlockMinutes();
   var from=planned.plusMinutes(s.getOvertimeGraceMinutes());var overtime=usagePrice(s,from,from.plusMinutes(minutes));
   return new Billing(s.getAgreedAmount(),overtime,s.getAgreedAmount().add(overtime),s.getOvertimeGraceMinutes(),normal.overtimeMinutes());
  }
  var amount=usage(s).isEmpty()?PlayPricing.price(read(s),s.getStartedAt(),s.getStartedAt().plusSeconds(seconds)).amount():usagePrice(s,s.getStartedAt(),end);return new Billing(amount,BigDecimal.ZERO,amount,0,0);
 }
 public void priceReductionRefund(AcademyRunningSession s,LocalDateTime time,String actor){
  if(s.getAgreedAmount()==null||s.getPaidAmount().compareTo(s.getAgreedAmount())<=0)return;
  var pending=em.createQuery("select coalesce(sum(r.amount-r.completedAmount),0) from ReservationRefund r where r.academyId=:a and r.sessionId=:s",BigDecimal.class).setParameter("a",s.getAcademyId()).setParameter("s",s.getId()).getSingleResult();var amount=s.getPaidAmount().subtract(s.getAgreedAmount()).subtract(pending);if(amount.signum()<=0)return;var r=new ReservationRefund();r.setAcademyId(s.getAcademyId());r.setSessionId(s.getId());r.setAmount(amount);r.setCreatedAt(time);r.setRecordedBy(actor);r.setReason("RESCHEDULE_PRICE_REDUCTION");em.persist(r);
 }
 public void refundObligation(AcademyRunningSession s,LocalDateTime time,String actor,String reason){
  if(s.getPaidAmount()==null||s.getPaidAmount().signum()<=0)return;
  var p=settings(s.getAcademyId(),s.getSportId());var percent=s.getReservedStart()!=null&& !time.plusMinutes(p.getCancellationNoticeMinutes()).isAfter(s.getReservedStart())?p.getRefundBeforePercent():p.getRefundAfterPercent();
  if(reason.contains("NO_SHOW"))percent=p.getNoShowRefundPercent();
  var amount=s.getPaidAmount().multiply(percent).divide(BigDecimal.valueOf(100),2,RoundingMode.HALF_UP);
  var existing=em.createQuery("select coalesce(sum(r.amount-r.completedAmount),0) from ReservationRefund r where r.academyId=:a and r.sessionId=:s",BigDecimal.class).setParameter("a",s.getAcademyId()).setParameter("s",s.getId()).getSingleResult();amount=amount.subtract(existing).max(BigDecimal.ZERO);
  if(amount.signum()==0)return;var r=new ReservationRefund();r.setAcademyId(s.getAcademyId());r.setSessionId(s.getId());r.setAmount(amount);r.setReason(reason);r.setCreatedAt(time);r.setRecordedBy(actor);em.persist(r);
 }
 public OperationalSettings settings(Long academy,Long sport){return policy(academy,sport).getSettings();}
 public BigDecimal requiredAdvance(AcademyRunningSession s){
  if(covered(s))return BigDecimal.ZERO;
  var p=settings(s.getAcademyId(),s.getSportId());var amount=s.getAgreedAmount()==null?BigDecimal.ZERO:s.getAgreedAmount().subtract(s.getMembershipCoveredAmount()==null?BigDecimal.ZERO:s.getMembershipCoveredAmount()).max(BigDecimal.ZERO);
  return switch(p.getAdvanceMode()){case "FULL"->amount;case "PARTIAL"->("PERCENT".equals(p.getAdvanceType())?amount.multiply(p.getAdvanceValue()).divide(BigDecimal.valueOf(100),2,RoundingMode.HALF_UP):p.getAdvanceValue()).min(amount);default->BigDecimal.ZERO;};
 }
 public CustomerCreditPolicy creditPolicy(Long academy){var p=em.find(CustomerCreditPolicy.class,academy);if(p==null){p=new CustomerCreditPolicy();p.setAcademyId(academy);}return p;}
 public BigDecimal outstanding(Long academy,Long customer){if(customer==null)return BigDecimal.ZERO;return em.createQuery("select coalesce(sum(s.totalAmount-s.paidAmount),0) from AcademyRunningSession s where s.academyId=:a and s.customerId=:c and s.status in ('STOPPED','UNCONFIRMED') and s.totalAmount>s.paidAmount",BigDecimal.class).setParameter("a",academy).setParameter("c",customer).getSingleResult();}
 public void checkCredit(com.arena.core.training.AcademyAuthorization.Actor a,AcademyRunningSession s,BigDecimal additional,String approvalReason){
  if(approvalReason!=null&&!approvalReason.isBlank()&&!a.operations())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);if(s.getCustomerId()==null)return;var p=creditPolicy(s.getAcademyId());var debt=outstanding(s.getAcademyId(),s.getCustomerId());
  boolean exceeds=debt.signum()>0&&debt.compareTo(p.getCreditLimit())>=0||additional!=null&&debt.add(additional).compareTo(p.getCreditLimit())>0;
  if(!exceeds||Set.of("ALLOW","WARN").contains(p.getMode()))return;
  if("BLOCK".equals(p.getMode())||!a.operations()||approvalReason==null||approvalReason.isBlank())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
 }
 public List<FacilityUsage> usage(AcademyRunningSession s){return em.createQuery("from FacilityUsage where academyId=:a and sessionId=:s order by startedAt,id",FacilityUsage.class).setParameter("a",s.getAcademyId()).setParameter("s",s.getId()).getResultList();}
 public void beginUsage(AcademyRunningSession s,String actor){
  if(!usage(s).isEmpty())return;
  appendUsage(s,s.getStartedAt(),actor);
 }
 private void appendUsage(AcademyRunningSession s,LocalDateTime time,String actor){var u=new FacilityUsage();u.setAcademyId(s.getAcademyId());u.setSessionId(s.getId());u.setFacilityId(s.getFacilityId());u.setStartedAt(time);try{u.setPricingSnapshot(s.getPricingSnapshot()==null?json.writeValueAsString(new Snapshot(s.getRatePerHour(),List.of())):s.getPricingSnapshot());}catch(Exception e){throw new IllegalStateException(e);}u.setRecordedBy(actor);em.persist(u);em.flush();}
 private Snapshot readUsage(FacilityUsage u){try{return json.readValue(u.getPricingSnapshot(),Snapshot.class);}catch(Exception e){throw new IllegalStateException(e);}}
 public BigDecimal usagePrice(AcademyRunningSession s,LocalDateTime from,LocalDateTime to){
  var rows=usage(s);if(rows.isEmpty())return PlayPricing.price(read(s),from,to).amount();
  BigDecimal total=BigDecimal.ZERO;
  for(int i=0;i<rows.size();i++){var u=rows.get(i);var effectiveStart=u.getStartedAt().plusSeconds(u.getPausedSeconds());var a=from.isAfter(effectiveStart)?from:effectiveStart;var b=i==rows.size()-1||u.getEndedAt()==null||to.isBefore(u.getEndedAt())?to:u.getEndedAt();if(b.isAfter(a))total=total.add(PlayPricing.price(readUsage(u),a,b).amount());}return total.setScale(2,RoundingMode.HALF_UP);
 }
 public void transferUsage(AcademyRunningSession s,AcademyPlayArea destination,LocalDateTime time,String actor){
  beginUsage(s,actor);var current=usage(s).stream().filter(u->u.getEndedAt()==null).findFirst().orElseThrow();
  if(s.getPricingSnapshot()==null)current.setPausedSeconds(s.getTotalPausedSeconds()==null?0:s.getTotalPausedSeconds());
  var snapshot=snapshot(destination);
  if("FIXED".equals(s.getSessionType())&&s.getPlannedEndAt()!=null&&time.isBefore(s.getPlannedEndAt())){
   var previous=PlayPricing.price(read(s),time,s.getPlannedEndAt()).amount();var next=PlayPricing.price(snapshot,time,s.getPlannedEndAt()).amount();
   s.setAgreedAmount(s.getAgreedAmount().add(next).subtract(previous));
   if(s.getMembershipId()!=null)s.setMembershipCoveredAmount(s.getAgreedAmount());
  }
  current.setEndedAt(time);current.setCharges(PlayPricing.price(readUsage(current),current.getStartedAt().plusSeconds(current.getPausedSeconds()),time).amount());em.flush();
  if(s.getPricingSnapshot()==null){s.setSessionType("OPEN");s.setOvertimeGraceMinutes(0);s.setOvertimeMode("NONE");s.setOvertimeBlockMinutes(30);}
  s.setFacilityId(destination.getId());s.setRatePerHour(destination.getHourlyRate());try{s.setPricingSnapshot(json.writeValueAsString(snapshot));}catch(Exception e){throw new IllegalStateException(e);}
  appendUsage(s,time,actor);
 }
 public record UsageQuote(Long facilityId,LocalDateTime startedAt,LocalDateTime endedAt,long billableSeconds,BigDecimal hourlyRate,BigDecimal charges,boolean estimated){}
 public void endUsage(AcademyRunningSession s,LocalDateTime time){allocateUsage(s,time,null,true);}
 public List<UsageQuote> usagePreview(AcademyRunningSession s,LocalDateTime time,BigDecimal total){return allocateUsage(s,time,total,false);}
 private long usagePaused(AcademyRunningSession s,FacilityUsage u,int index,LocalDateTime time,boolean finish){long paused=s.getPricingSnapshot()==null&&index==0?(s.getTotalPausedSeconds()==null?0:s.getTotalPausedSeconds()):u.getPausedSeconds();if(!finish&&u.getEndedAt()==null&&s.getPausedAt()!=null)paused+=Math.max(0,Duration.between(s.getPausedAt(),time).getSeconds());return paused;}
 private List<UsageQuote> allocateUsage(AcademyRunningSession s,LocalDateTime time,BigDecimal previewTotal,boolean finish){
  var rows=usage(s);if(rows.isEmpty())return List.of();if(finish&&s.getPricingSnapshot()==null)rows.get(0).setPausedSeconds(s.getTotalPausedSeconds()==null?0:s.getTotalPausedSeconds());var weights=new ArrayList<BigDecimal>();
  var fixed="FIXED".equals(s.getSessionType());var planned=s.getPlannedEndAt();
  for(int i=0;i<rows.size();i++){
   var u=rows.get(i);var end=u.getEndedAt()==null?time:u.getEndedAt();BigDecimal weight;
   if(fixed&&planned!=null){var normalEnd=i==rows.size()-1?planned:end.isBefore(planned)?end:planned;weight=PlayPricing.price(readUsage(u),u.getStartedAt(),normalEnd).amount();var bill=billing(s,time,Duration.between(s.getStartedAt(),time).getSeconds());long minutes=bill.overtimeMinutes();if("BLOCK".equals(s.getOvertimeMode()))minutes=((minutes+s.getOvertimeBlockMinutes()-1)/s.getOvertimeBlockMinutes())*s.getOvertimeBlockMinutes();if(!"NONE".equals(s.getOvertimeMode())&&minutes>0){var from=planned.plusMinutes(s.getOvertimeGraceMinutes());if(u.getStartedAt().isAfter(from))from=u.getStartedAt();var to=i==rows.size()-1?planned.plusMinutes(s.getOvertimeGraceMinutes()+minutes):end;var horizon=planned.plusMinutes(s.getOvertimeGraceMinutes()+minutes);if(to.isAfter(horizon))to=horizon;weight=weight.add(PlayPricing.price(readUsage(u),from,to).amount());}}
   else weight=PlayPricing.price(readUsage(u),u.getStartedAt().plusSeconds(usagePaused(s,u,i,time,finish)),end).amount();weights.add(weight);
  }
  var weightTotal=weights.stream().reduce(BigDecimal.ZERO,BigDecimal::add);var net=previewTotal!=null?previewTotal:s.getTotalAmount()==null?weightTotal:s.getTotalAmount();BigDecimal assigned=BigDecimal.ZERO;
  var result=new ArrayList<UsageQuote>();for(int i=0;i<rows.size();i++){var u=rows.get(i);var end=u.getEndedAt()==null?time:u.getEndedAt();if(finish&&u.getEndedAt()==null)u.setEndedAt(time);var value=i==rows.size()-1?net.subtract(assigned):weightTotal.signum()==0?BigDecimal.ZERO:net.multiply(weights.get(i)).divide(weightTotal,2,RoundingMode.HALF_UP);value=value.min(net.subtract(assigned).max(BigDecimal.ZERO));if(finish)u.setCharges(value);result.add(new UsageQuote(u.getFacilityId(),u.getStartedAt(),u.getEndedAt(),Math.max(0,Duration.between(u.getStartedAt(),end).getSeconds()-usagePaused(s,u,i,time,finish)),readUsage(u).defaultRate(),value,!finish&&u.getEndedAt()==null));assigned=assigned.add(value);}
  return result;
 }

 public PlayMembership membership(Long academy,Long id){var m=em.find(PlayMembership.class,id,LockModeType.PESSIMISTIC_WRITE);if(m==null||!m.getAcademyId().equals(academy))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);return m;}
 public void scrubCustomer(Long academy,Long id){
  em.createQuery("update AcademyRunningSession set playerName=null where academyId=:a and customerId=:c").setParameter("a",academy).setParameter("c",id).executeUpdate();
  em.createQuery("update PlaySeries set customerName='Deleted customer' where academyId=:a and id in (select s.seriesId from AcademyRunningSession s where s.academyId=:a and s.customerId=:c)").setParameter("a",academy).setParameter("c",id).executeUpdate();
  em.createQuery("update AcademyRunningSession set customerId=null where academyId=:a and customerId=:c").setParameter("a",academy).setParameter("c",id).executeUpdate();
  em.createQuery("update PlayMembership set customerName='Deleted customer',customerId=null where academyId=:a and customerId=:c").setParameter("a",academy).setParameter("c",id).executeUpdate();
 
 }
 public void customer(AcademyRunningSession session,Long id){if(id==null)return;var c=em.find(com.arena.core.publicclub.ClubCustomer.class,id);if(c==null||!c.getAcademyId().equals(session.getAcademyId())||c.getDeletedAt()!=null)throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);session.setCustomerId(id);session.setPlayerName(com.arena.core.sessions.RunningSessionContracts.playerLabel(c.getName()));}
 public void reserveCredits(AcademyRunningSession s,Long id,LocalDateTime start,LocalDateTime end,String actor){
  var m=membership(s.getAcademyId(),id);
  if(!m.getSportId().equals(s.getSportId())||!"ACTIVE".equals(m.getStatus())||start.toLocalDate().isBefore(m.getStartsOn())||end==null||end.toLocalDate().isAfter(m.getEndsOn()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
  customer(s,m.getCustomerId());
  if(!"CREDIT".equals(m.getType()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  int minutes=Math.toIntExact((Duration.between(start,end).getSeconds()+59)/60);
  if(minutes<1||m.getPurchasedMinutes()-m.getReservedMinutes()-m.getConsumedMinutes()<minutes)throw new ArenaOpsException(ErrorCode.MEMBERSHIP_CREDITS_INSUFFICIENT);
  m.setReservedMinutes(m.getReservedMinutes()+minutes);s.setMembershipId(id);s.setCreditMinutes((s.getCreditMinutes()==null?0:s.getCreditMinutes())+minutes);s.setMembershipCoveredAmount(s.getAgreedAmount());credit(m,s,"RESERVE",minutes,actor);
 }
 public void release(AcademyRunningSession s,boolean consume,String actor){
  if(s.getMembershipId()==null||s.getCreditMinutes()==null||s.getCreditMinutes()==0)return;
  var m=membership(s.getAcademyId(),s.getMembershipId());int n=s.getCreditMinutes();m.setReservedMinutes(m.getReservedMinutes()-n);if(consume)m.setConsumedMinutes(m.getConsumedMinutes()+n);credit(m,s,consume?"CONSUME":"RELEASE",n,actor);s.setCreditMinutes(0);
 }
 public void credit(PlayMembership m,AcademyRunningSession s,String action,int minutes,String actor){var e=new PlayCreditEntry();e.setAcademyId(m.getAcademyId());e.setMembershipId(m.getId());e.setSessionId(s==null?null:s.getId());e.setAction(action);e.setMinutes(minutes);e.setRecordedAt(LocalDateTime.now());e.setRecordedBy(actor);em.persist(e);}
 public boolean covered(AcademyRunningSession s){return s.getMembershipId()!=null;}
 public BigDecimal charge(AcademyRunningSession s,LocalDateTime end,long seconds){var bill=billing(s,end,seconds);if(bill==null)return null;return covered(s)?bill.total().subtract(s.getMembershipCoveredAmount()==null?s.getAgreedAmount():s.getMembershipCoveredAmount()).max(BigDecimal.ZERO):bill.total();}
}
