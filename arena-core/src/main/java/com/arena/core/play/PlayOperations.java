package com.arena.core.play;
import static com.arena.core.play.PlayContracts.*;
import com.arena.core.training.*;
import com.arena.core.sessions.*;
import com.arena.core.exception.*;
import com.arena.core.facility.*;
import com.arena.core.billing.*;
import com.arena.core.service.AuditService;
import com.arena.core.enums.AuditActorType;
import com.arena.core.repository.CustomerRepository;
import com.arena.core.publicclub.ClubCustomer;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.*;
import java.time.*;
import java.math.*;
import java.util.*;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional @lombok.RequiredArgsConstructor
public class PlayOperations {
 @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.finance.FinanceCurrency financeCurrency;

 @org.springframework.beans.factory.annotation.Autowired(required=false) private TrainingAllocations trainingAllocations;
 @PersistenceContext private EntityManager em;
 private final AcademyAuthorization auth;private final AcademySportRepository sports;
 private final AcademyPlayAreaRepository facilities;private final FacilityService facilityService;
 private final AcademyRunningSessionRepository sessions;private final RunningSessionService running;
 private final PlayEngine engine;private final CustomerRepository customers;private final ObjectMapper json;
 private final AcademyPaymentRepository payments;private final AuditService audit;
 private AcademySport sport(Long academy,Long id){return sports.findById(id).filter(s->s.getAcademyId().equals(academy)).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));}
 private AcademyAuthorization.Actor operator(Jwt jwt,Long sport){var a=auth.actor(jwt);sport(a.academyId(),sport);if(!a.manager()&&!a.roles().contains("STAFF")&&(a.membership()==null||!(a.roles().contains("INSTRUCTOR")||a.roles().contains("COACH")||"COACH".equals(a.membership().getRole()))||!a.permitted("MANAGE_BOOKINGS")||!a.membership().getSportIds().contains(sport)))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
 public ZoneId zone(Long academy){return ZoneId.of(customers.findById(academy).map(c->c.getTrainingTimezone()).filter(Objects::nonNull).orElse("Asia/Kolkata"));}
 public Map<String,Object> context(Jwt jwt,Long sport){var a=operator(jwt,sport);return Map.of("policy",engine.policy(a.academyId(),sport),"rules",engine.rules(a.academyId(),sport),"timezone",zone(a.academyId()).getId());}
 public PlayPolicy policy(Jwt jwt,Long sport,Policy r){var a=auth.owner(jwt);sport(a.academyId(),sport);if(!Set.of(15,30,60).contains(r.slotMinutes())||!Set.of("NONE","PER_MINUTE","BLOCK").contains(r.overtimeMode())||r.opensAt()==null||r.closesAt()==null||!r.closesAt().isAfter(r.opensAt())||r.opensAt().getSecond()!=0||r.closesAt().getSecond()!=0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  var p=engine.policy(a.academyId(),sport);if(!Objects.equals(p.getVersion(),r.version()))throw new ArenaOpsException(ErrorCode.RECORD_CHANGED);
  p.setSlotMinutes(r.slotMinutes());p.setGraceMinutes(r.graceMinutes());p.setOvertimeMode(r.overtimeMode());p.setBlockMinutes(r.blockMinutes());p.setOpensAt(r.opensAt());p.setClosesAt(r.closesAt());
  if(!em.contains(p)){p.setVersion(null);em.persist(p);}em.flush();event(a,"POLICY",sport.toString());return p;
 }
 public PlayRateRule rule(Jwt jwt,Long sport,Rule r){var a=auth.owner(jwt);sport(a.academyId(),sport);var days=PlayEngine.days(r.weekdays());if(r.startsAt()==null||r.endsAt()==null||!r.endsAt().isAfter(r.startsAt()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  if(r.facilityId()!=null){var f=facilities.findById(r.facilityId()).filter(v->v.getAcademyId().equals(a.academyId())&&v.getSportId().equals(sport)).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));}
  for(var existing:engine.rules(a.academyId(),sport))if(Objects.equals(existing.getFacilityId(),r.facilityId())&&!Collections.disjoint(PlayEngine.days(existing.getWeekdays()),r.weekdays())&&existing.getStartsAt().isBefore(r.endsAt())&&existing.getEndsAt().isAfter(r.startsAt()))throw new ArenaOpsException(ErrorCode.PRICING_RULE_OVERLAP);
  var rule=new PlayRateRule();rule.setAcademyId(a.academyId());rule.setSportId(sport);rule.setFacilityId(r.facilityId());rule.setName(r.name().strip());rule.setWeekdays(days);rule.setStartsAt(r.startsAt());rule.setEndsAt(r.endsAt());rule.setHourlyRate(r.hourlyRate());em.persist(rule);event(a,"PRICING_CREATED",r.name());return rule;
 }
 public void removeRule(Jwt jwt,Long id){var a=auth.owner(jwt);var r=em.find(PlayRateRule.class,id);if(r==null||!a.academyId().equals(r.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);r.setActive(false);event(a,"PRICING_RETIRED",id.toString());}
 public Price quote(Jwt jwt,Long facility,Window window){var a=auth.actor(jwt);var f=facilityService.requireEligibleLocked(jwt,a.academyId(),facility);operator(jwt,f.getSportId());if(window.start()==null||window.end()==null||!window.end().isAfter(window.start())||Duration.between(window.start(),window.end()).toDays()>7)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);return PlayPricing.price(engine.snapshot(f),window.start(),window.end());}
 public Map<String,Object> calendar(Jwt jwt,Long sport,LocalDate date){var a=operator(jwt,sport);if(date==null)date=LocalDate.now(zone(a.academyId()));final var day=date;if(trainingAllocations!=null)trainingAllocations.materializeDay(a.academyId(),day);var all=sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(a.academyId(),"RESERVED");var active=sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(a.academyId(),"STARTED");var rows=new ArrayList<AcademyRunningSession>();java.util.stream.Stream.concat(all.stream(),active.stream()).filter(s->s.getSportId().equals(sport)).filter(s->"STARTED".equals(s.getStatus())||s.getReservedStart().toLocalDate().equals(day)).forEach(rows::add);
  return Map.of("date",date,"timezone",zone(a.academyId()).getId(),"policy",engine.policy(a.academyId(),sport),"courts",facilities.findByAcademyIdAndSportIdOrderById(a.academyId(),sport).stream().filter(AcademyPlayArea::isActive).toList(),"bookings",rows.stream().map(b->calendarBooking(a,b)).toList());
 }
 private CalendarBooking calendarBooking(AcademyAuthorization.Actor a,AcademyRunningSession b){return new CalendarBooking(b.getId(),b.getFacilityId(),b.getPlayerName(),b.getStatus(),b.getReservedStart(),b.getReservedEnd(),b.getStartedAt(),b.getPlannedEndAt(),b.getSeriesId(),b.getMembershipId(),b.getCustomerId(),a.operations()?b.getAgreedAmount():null,b.getTrainingBatchId(),b.getPaidAmount().compareTo(b.getRequiredAdvance())<0?"ADVANCE_PENDING":"CONFIRMED",a.operations()?b.getRequiredAdvance():null,a.operations()?b.getPaidAmount():null);}
 public List<Map<String,Object>> availability(Jwt jwt,Long sportId,Window window) {
  var a=operator(jwt,sportId);var from=window.start();var to=window.end();
  if(from==null||to==null||!to.isAfter(from)||from.isBefore(LocalDateTime.now(zone(a.academyId()))))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  engine.grid(a.academyId(),sportId,from,to);
  var result=new ArrayList<Map<String,Object>>();
  for(var f:facilities.findByAcademyIdAndSportIdOrderById(a.academyId(),sportId)){
   if(!f.isActive()||!FacilityContracts.configured(f))continue;
   facilityService.requireEligibleLocked(jwt,a.academyId(),f.getId());
   var row=new LinkedHashMap<String,Object>();row.put("facilityId",f.getId());
   boolean free=running.windowAvailable(a.academyId(),f.getId(),from,to,null);row.put("available",free);
   row.put("reason",free?"Available":"Blocking occupancy");
   if(!free)for(var other:sessions.findByAcademyIdAndFacilityIdAndStatusIn(a.academyId(),f.getId(),List.of("RESERVED","STARTED"))){
    var start="RESERVED".equals(other.getStatus())?other.getReservedStart():other.getStartedAt();var end="RESERVED".equals(other.getStatus())?other.getReservedEnd():other.getPlannedEndAt();
    if((start==null||start.isBefore(to))&&(end==null||end.isAfter(from))){row.put("reason",other.getTrainingBatchId()!=null?"Training session":"STARTED".equals(other.getStatus())?"Running session":other.getSeriesId()!=null?"Recurring reservation":"Reservation");row.put("occupiedStart",start);row.put("occupiedEnd",end);break;}
   }
   if(free)row.put("price",PlayPricing.price(engine.snapshot(f),from,to));result.add(row);
  }
  return result;
 }
 public List<Map<String,Object>> seriesList(Jwt jwt,Long sportId){
  var a=operator(jwt,sportId);var now=LocalDateTime.now(zone(a.academyId()));
  return em.createQuery("from PlaySeries where academyId=:a and sportId=:s order by id desc",PlaySeries.class).setParameter("a",a.academyId()).setParameter("s",sportId).getResultList().stream().map(series->{
   var occurrences=em.createQuery("from AcademyRunningSession where academyId=:a and seriesId=:s order by reservedStart",AcademyRunningSession.class).setParameter("a",a.academyId()).setParameter("s",series.getId()).getResultList();
   var row=new LinkedHashMap<String,Object>();row.put("series",series);row.put("occurrences",occurrences.stream().map(b->calendarBooking(a,b)).toList());
   row.put("nextOccurrence",occurrences.stream().filter(b->"RESERVED".equals(b.getStatus())).map(AcademyRunningSession::getReservedStart).filter(t->!t.isBefore(now)).min(LocalDateTime::compareTo).orElse(null));row.put("status",occurrences.stream().anyMatch(b->"RESERVED".equals(b.getStatus())&&b.getReservedEnd().isAfter(now))?"ACTIVE":"ENDED");return (Map<String,Object>)row;
  }).toList();
 }
 private record Occurrence(Long facility,LocalDateTime start,LocalDateTime end){}
 private List<Occurrence> plan(Jwt jwt,AcademyAuthorization.Actor a,Series r){
  var s=sport(a.academyId(),r.sportId());if(!s.isActive()||!s.isSessions()||r.startsOn()==null||r.endsOn()==null||r.endsOn().isBefore(r.startsOn())||Duration.between(r.startsOn().atStartOfDay(),r.endsOn().atStartOfDay()).toDays()>366||r.startsAt()==null||r.endsAt()==null||!r.endsAt().isAfter(r.startsAt())||!Set.of("FIXED","FLEXIBLE").contains(r.allocation()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  PlayEngine.days(r.weekdays());var courts=facilities.findByAcademyIdAndSportIdOrderById(a.academyId(),r.sportId()).stream().filter(f->f.isActive()&&FacilityContracts.configured(f)).filter(f->!"FIXED".equals(r.allocation())||Objects.equals(f.getId(),r.facilityId())).toList();if(courts.isEmpty())throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  // Lock in stable order, even when allocating different courts on each date.
  for(var court:courts)facilityService.requireEligibleLocked(jwt,a.academyId(),court.getId());
  var planned=new ArrayList<Occurrence>();var conflicts=new ArrayList<Map<String,Object>>();
  for(var date=r.startsOn();!date.isAfter(r.endsOn());date=date.plusDays(1)){
   if(!r.weekdays().contains(date.getDayOfWeek().getValue()))continue;var start=date.atTime(r.startsAt());var end=date.atTime(r.endsAt());engine.grid(a.academyId(),r.sportId(),start,end);
   if(start.isBefore(LocalDateTime.now(zone(a.academyId()))))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
   Long chosen=null;
   for(var court:courts){boolean conflict=false;for(var other:sessions.findByAcademyIdAndFacilityIdAndStatusIn(a.academyId(),court.getId(),List.of("RESERVED","STARTED"))){var from="RESERVED".equals(other.getStatus())?other.getReservedStart():other.getStartedAt();var to="RESERVED".equals(other.getStatus())?other.getReservedEnd():other.getPlannedEndAt();if((from==null||from.isBefore(end))&&(to==null||to.isAfter(start))){conflict=true;break;}}if(!conflict){chosen=court.getId();break;}}
   if(chosen==null)conflicts.add(Map.of("start",start.toString(),"end",end.toString(),"message","No eligible court available"));else planned.add(new Occurrence(chosen,start,end));
  }
  if(!conflicts.isEmpty())throw new FacilityFailure(ErrorCode.PLAY_BOOKING_CONFLICT,"RECURRING_CONFLICT",Map.of(),conflicts);
  if(planned.isEmpty())throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);return planned;
 }
 public PlaySeries series(Jwt jwt,Series request,String key){var a=operator(jwt,request.sportId());return createSeries(jwt,a,request,key,null);}
 private String fingerprint(Object r){try{return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(r)));}catch(Exception e){throw new IllegalStateException(e);}}
 private PlaySeries createSeries(Jwt jwt,AcademyAuthorization.Actor a,Series r,String key,Long membership){
  UUID.fromString(key);String fp=fingerprint(r);var previous=em.createQuery("from PlaySeries where academyId=:a and requestKey=:k",PlaySeries.class).setParameter("a",a.academyId()).setParameter("k",key).getResultList();if(!previous.isEmpty()){if(!fp.equals(previous.get(0).getFingerprint()))throw new ArenaOpsException(ErrorCode.REQUEST_ALREADY_USED);return previous.get(0);}
  if(membership!=null){var m=engine.membership(a.academyId(),membership);if(r.startsOn().isBefore(m.getStartsOn())||r.endsOn().isAfter(m.getEndsOn())||!m.getSportId().equals(r.sportId()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}
  var occurrences=plan(jwt,a,r);var series=new PlaySeries();series.setAcademyId(a.academyId());series.setSportId(r.sportId());series.setCustomerName(r.customerName());series.setFacilityId(r.facilityId());series.setMembershipId(membership);series.setStartsOn(r.startsOn());series.setEndsOn(r.endsOn());series.setWeekdays(PlayEngine.days(r.weekdays()));series.setStartsAt(r.startsAt());series.setEndsAt(r.endsAt());series.setAllocation(r.allocation());series.setRequestKey(key);series.setFingerprint(fp);em.persist(series);em.flush();
  for(var o:occurrences){var view=running.reserve(jwt,new RunningSessionContracts.Reserve(o.facility(),r.customerName(),o.start(),o.end(),null,r.customerId()));var session=sessions.findByIdAndAcademyIdForUpdate(view.id(),a.academyId()).orElseThrow();session.setSeriesId(series.getId());if(membership!=null){if(session.getPricingSnapshot()==null)engine.capture(session,facilities.findById(o.facility()).orElseThrow(),o.start(),o.end());engine.customer(session,engine.membership(a.academyId(),membership).getCustomerId());session.setMembershipId(membership);session.setMembershipCoveredAmount(session.getAgreedAmount());session.setRequiredAdvance(BigDecimal.ZERO);session.setPaymentDueAt(null);}}
  event(a,"SERIES_CREATED",series.getId().toString());return series;
 }
 public void cancelFuture(Jwt jwt,Long seriesId,LocalDate from){var a=auth.actor(jwt);var series=em.find(PlaySeries.class,seriesId);if(series==null||!series.getAcademyId().equals(a.academyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);operator(jwt,series.getSportId());if(from==null||from.isBefore(LocalDate.now(zone(a.academyId()))))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);for(var session:sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(a.academyId(),"RESERVED"))if(Objects.equals(session.getSeriesId(),seriesId)&&!session.getReservedStart().toLocalDate().isBefore(from))running.cancelReservation(jwt,session.getId());event(a,"SERIES_CANCELLED_FROM",seriesId+":"+from);}
 public List<Map<String,Object>> eligible(Jwt jwt,Long sportId){var a=operator(jwt,sportId);var today=LocalDate.now(zone(a.academyId()));return em.createQuery("from PlayMembership where academyId=:a and sportId=:s and type='CREDIT' and status='ACTIVE' and startsOn<=:d and endsOn>=:d order by customerName",PlayMembership.class).setParameter("a",a.academyId()).setParameter("s",sportId).setParameter("d",today).getResultList().stream().map(m->Map.<String,Object>of("id",m.getId(),"label",m.getCustomerName()+" · "+m.getPlanName(),"customerName",m.getCustomerName(),"availableMinutes",m.getPurchasedMinutes()-m.getReservedMinutes()-m.getConsumedMinutes(),"endsOn",m.getEndsOn())).toList();}
 @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.training.TrainingMembershipBilling trainingBilling;
 public MemberView trainingView(AcademyAuthorization.Actor a,PlayMembership m){if(!a.academyId().equals(m.getAcademyId())||!"TRAINING".equals(m.getType())||!a.permitted("ASSIGN_MEMBERSHIPS")&&!a.permitted("RENEW_MEMBERSHIPS")&&!a.permitted("COLLECT_FEES")||!a.manager()&&!assignedStudent(a,m.getStudentId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return memberView(a,m);}
 /** Source-owned term candidates; no unrelated receipt/credit/usage hydration for the attention queue. */
 public List<PlayMembership> renewalCandidates(Jwt jwt){var a=auth.operations(jwt);return em.createQuery("from PlayMembership where academyId=:a and type<>'TRAINING' and status<>'CANCELLED' order by endsOn,id",PlayMembership.class).setParameter("a",a.academyId()).getResultList();}
 public List<MemberView> members(Jwt jwt){var a=membershipDesk(jwt,"MEMBERSHIP_VERIFY");return em.createQuery("from PlayMembership where academyId=:a order by id desc",PlayMembership.class).setParameter("a",a.academyId()).getResultList().stream().filter(m->a.operations()||!"TRAINING".equals(m.getType())).map(m->memberView(a,m)).toList();}
 private MemberView memberView(AcademyAuthorization.Actor a,PlayMembership m){
  var paid=em.createQuery("select coalesce(sum(p.amount),0) from AcademyPayment p where p.academyId=:a and p.reference like :r",BigDecimal.class).setParameter("a",a.academyId()).setParameter("r","MEMBERSHIP:"+m.getId()+":%").getSingleResult().add(Objects.requireNonNullElse(m.getCreditApplied(),BigDecimal.ZERO));
  var ledger=em.createQuery("from PlayCreditEntry where academyId=:a and membershipId=:m order by id",PlayCreditEntry.class).setParameter("a",a.academyId()).setParameter("m",m.getId()).getResultList();
  var usage=em.createQuery("from AcademyRunningSession where academyId=:a and membershipId=:m order by id",AcademyRunningSession.class).setParameter("a",a.academyId()).setParameter("m",m.getId()).getResultList();
  var copy=m;if(m.getTrainingPlanKind()==null&&LocalDate.now(zone(a.academyId())).isAfter(m.getEndsOn()))m.setStatus("EXPIRED");
  return new MemberView(copy,paid,"ACTIVE".equals(m.getStatus())?m.getPurchasedMinutes()-m.getReservedMinutes()-m.getConsumedMinutes():0,ledger,usage);
 }
 public MemberView activate(Jwt jwt,Member r,String key){var a=membershipDesk(jwt,"MEMBERSHIP_SELL");if(!a.operations()&&"TRAINING".equals(r.type()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return activateAuthorized(jwt,a,r,key);}
 /** Recreational membership desk: owners and full managers as before; operational staff only with the owner-granted permission.
  *  Standard managers keep their existing (unchanged) membership access. */
 private AcademyAuthorization.Actor membershipDesk(Jwt jwt,String permission){var a=auth.actor(jwt);if(a.operations()||!a.manager()&&a.can(permission))return a;throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);}
 public MemberView activateTraining(Jwt jwt,Member r,String key){var a=auth.actor(jwt);if(!"TRAINING".equals(r.type())||!a.permitted("ASSIGN_MEMBERSHIPS")&&!a.permitted("RENEW_MEMBERSHIPS"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return activateAuthorized(jwt,a,r,key);}
 private MemberView activateAuthorized(Jwt jwt,AcademyAuthorization.Actor a,Member r,String key){sport(a.academyId(),r.sportId());UUID.fromString(key);String fp=fingerprint(r);var previous=em.createQuery("from PlayMembership where academyId=:a and requestKey=:k",PlayMembership.class).setParameter("a",a.academyId()).setParameter("k",key).getResultList();if(!previous.isEmpty()){if(!fp.equals(previous.get(0).getFingerprint()))throw new ArenaOpsException(ErrorCode.REQUEST_ALREADY_USED);return memberView(a,previous.get(0));}
  if(!Set.of("CREDIT","FIXED_SLOT","TRAINING").contains(r.type())||r.startsOn()==null||r.endsOn()==null||r.endsOn().isBefore(r.startsOn())||r.endsOn().isBefore(LocalDate.now(zone(a.academyId())))||r.purchasedMinutes()<0||("CREDIT".equals(r.type())&&r.purchasedMinutes()<1))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  if(r.customerId()!=null){var c=em.find(ClubCustomer.class,r.customerId());if(c==null||!c.getAcademyId().equals(a.academyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);}
  if("FIXED_SLOT".equals(r.type())&&(r.slots()==null||!r.slots().sportId().equals(r.sportId())||!r.slots().startsOn().equals(r.startsOn())||!r.slots().endsOn().equals(r.endsOn())))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  var m=new PlayMembership();m.setAcademyId(a.academyId());m.setSportId(r.sportId());m.setPlanName(r.planName());m.setCustomerName(r.customerName());m.setCustomerId(r.customerId());m.setType(r.type());m.setStartsOn(r.startsOn());m.setEndsOn(r.endsOn());m.setPrice(r.price());m.setPurchasedMinutes("CREDIT".equals(r.type())?r.purchasedMinutes():0);m.setRequestKey(key);m.setFingerprint(fp);if(financeCurrency!=null)financeCurrency.stamp(m);em.persist(m);em.flush();
  if("FIXED_SLOT".equals(r.type()))createSeries(jwt,a,r.slots(),key,m.getId());else if("CREDIT".equals(r.type()))engine.credit(m,null,"PURCHASE",r.purchasedMinutes(),a.user().getUsername());event(a,"MEMBERSHIP_ACTIVATED",m.getId().toString());return memberView(a,m);
 }
 public MemberView pay(Jwt jwt,Long id,Payment r,String key){var actor=auth.actor(jwt);boolean desk=!actor.manager()&&actor.can("MEMBERSHIP_SELL");var a=actor.permitted("COLLECT_FEES")||desk?actor:auth.operations(jwt);UUID.fromString(key);var m=engine.membership(a.academyId(),id);boolean training="TRAINING".equals(m.getType());if(!a.operations()&&!(training&&a.permitted("COLLECT_FEES")&&assignedStudent(a,m.getStudentId()))&&!(!training&&desk))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);if(!Set.of("CASH","UPI","CARD","BANK_TRANSFER","OTHER").contains(r.method()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);String ref="MEMBERSHIP:"+id+":"+key;
  var old=em.createQuery("from AcademyPayment where academyId=:a and reference=:r",AcademyPayment.class).setParameter("a",a.academyId()).setParameter("r",ref).getResultList();if(!old.isEmpty()){if(old.get(0).getAmount().compareTo(r.amount())!=0||!old.get(0).getMethod().equals(r.method()))throw new ArenaOpsException(ErrorCode.REQUEST_ALREADY_USED);return memberView(a,m);}
  var current=memberView(a,m);if(current.paidAmount().add(r.amount()).compareTo(m.getPayablePrice())>0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  var p=new AcademyPayment();p.setAcademyId(a.academyId());p.setAmount(r.amount());p.setPaymentDate(financeCurrency==null?LocalDate.now(zone(a.academyId())):financeCurrency.businessDate(a.academyId()));p.setMethod(r.method());p.setReference(ref);p.setRecordedBy(a.user().getUsername());p.setNotes("Membership purchase "+id);payments.saveAndFlush(stamp(p));if(trainingBilling!=null)trainingBilling.allocatePayment(a,m,p);event(a,"MEMBERSHIP_PAYMENT",ref);return memberView(a,m);
 }
 public PlaySeries replaceFuture(Jwt jwt,Long id,Series request,String key){
  var a=operator(jwt,request.sportId());var old=em.find(PlaySeries.class,id);
  if(old==null||!old.getAcademyId().equals(a.academyId())||!old.getSportId().equals(request.sportId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);
  // The outer transaction restores all old occurrences if any replacement conflicts.
  var replay=em.createQuery("from PlaySeries where academyId=:a and requestKey=:k",PlaySeries.class).setParameter("a",a.academyId()).setParameter("k",key).getResultList();
  if(!replay.isEmpty()){if(!fingerprint(request).equals(replay.get(0).getFingerprint()))throw new ArenaOpsException(ErrorCode.REQUEST_ALREADY_USED);return replay.get(0);}
  cancelFuture(jwt,id,request.startsOn());return createSeries(jwt,a,request,key,old.getMembershipId());
 }
 private void event(AcademyAuthorization.Actor a,String action,String detail){audit.record("PLAY_"+action,a.academyId(),AuditActorType.CUSTOMER,a.user().getUsername(),null,detail,null,null);}

 private boolean assignedStudent(AcademyAuthorization.Actor a,Long student){return a.manager()||a.membership()!=null&&student!=null&&em.createQuery("select count(e) from AcademyEnrollment e, TrainingBatch b join b.coachIds c where e.batchId=b.id and e.academyId=:a and b.academyId=:a and e.studentId=:s and c=:c",Long.class).setParameter("a",a.academyId()).setParameter("s",student).setParameter("c",a.membership().getId()).getSingleResult()>0;}
 public record TrainingEligibilityFacts(boolean valid,boolean withinGrace,boolean outstandingFees,String membershipStatus){}
 /** Shared membership facts for attendance; no lifecycle, renewal or financial permission changes. */
 public TrainingEligibilityFacts trainingEligibility(Long academy,Long student,Long sport,java.time.LocalDate day,Long linkedMembership,int graceDays){return trainingEligibility(academy,student,sport,day,linkedMembership,graceDays,null,null);}
 public TrainingEligibilityFacts trainingEligibility(Long academy,Long student,Long sport,java.time.LocalDate day,Long linkedMembership,int graceDays,Long batchId,Long sessionId){
  var candidates=em.createQuery("from PlayMembership where academyId=:a and studentId=:s and sportId=:p and type='TRAINING' order by endsOn desc",PlayMembership.class).setParameter("a",academy).setParameter("s",student).setParameter("p",sport).getResultList();
  var member=candidates.stream().filter(m->com.arena.core.training.TrainingMembershipRules.coversMembership(m,linkedMembership,candidates)).filter(m->"ACTIVE".equals(m.getStatus())&&!day.isBefore(m.getStartsOn())&&!day.isAfter(m.getEndsOn().plusDays(graceDays)))
   .filter(m->batchId==null||com.arena.core.training.TrainingMembershipRules.eligible(m,em.find(com.arena.core.training.TrainingBatch.class,batchId)))
   .filter(m->!"SESSION".equals(m.getTrainingPlanKind())||trainingBilling!=null&&(trainingBilling.remaining(m)>0||sessionId!=null&&em.createQuery("select coalesce(sum(c.delta),0) from TrainingSessionCredit c where c.academyId=:a and c.membershipId=:m and c.sessionId=:s and c.studentId=:p",Long.class).setParameter("a",academy).setParameter("m",m.getId()).setParameter("s",sessionId).setParameter("p",student).getSingleResult()<0)).findFirst().orElse(null);
  boolean fees=false;if(member!=null){var paid=em.createQuery("select coalesce(sum(p.amount),0) from AcademyPayment p where p.academyId=:a and p.reference like :r",java.math.BigDecimal.class).setParameter("a",academy).setParameter("r","MEMBERSHIP:"+member.getId()+":%").getSingleResult().add(Objects.requireNonNullElse(member.getCreditApplied(),BigDecimal.ZERO));fees=paid.compareTo(member.getPayablePrice())<0;}
  for(var charge:em.createQuery("from AcademyFeeCharge where academyId=:a and studentId=:s and dueDate<=:d",com.arena.core.billing.AcademyFeeCharge.class).setParameter("a",academy).setParameter("s",student).setParameter("d",day).getResultList()){var paid=em.createQuery("select coalesce(sum(p.amount),0) from AcademyPaymentAllocation p where p.academyId=:a and p.chargeId=:c",java.math.BigDecimal.class).setParameter("a",academy).setParameter("c",charge.getId()).getSingleResult();if(paid.compareTo(charge.getPayableAmount())<0){fees=true;break;}}
  var relevant=candidates.stream().filter(m->com.arena.core.training.TrainingMembershipRules.coversMembership(m,linkedMembership,candidates)).findFirst().orElse(null);
  String membershipStatus=member!=null?(day.isAfter(member.getEndsOn())?"WITHIN_GRACE":"VALID"):relevant==null?"MISSING":"PENDING_PAYMENT".equals(relevant.getStatus())?"PAYMENT_PENDING":!"ACTIVE".equals(relevant.getStatus())?"INACTIVE":day.isBefore(relevant.getStartsOn())?"NOT_STARTED":day.isAfter(relevant.getEndsOn().plusDays(graceDays))?"EXPIRED":batchId!=null&&!com.arena.core.training.TrainingMembershipRules.eligible(relevant,em.find(com.arena.core.training.TrainingBatch.class,batchId))?"BATCH_NOT_ELIGIBLE":"SESSION".equals(relevant.getTrainingPlanKind())?"SESSION_CREDITS_EXHAUSTED":"EXPIRED";
  return new TrainingEligibilityFacts(member!=null,member!=null&&day.isAfter(member.getEndsOn()),fees,membershipStatus);
 }

 private com.arena.core.billing.AcademyPayment stamp(com.arena.core.billing.AcademyPayment p){if(financeCurrency!=null)financeCurrency.stamp(p);return p;}
}
