package com.arena.core.sessions;

import static com.arena.core.sessions.RunningSessionContracts.*;

import com.arena.core.entity.CustomerEntity;
import com.arena.core.exception.ArenaOpsException;
import com.arena.core.exception.ErrorCode;
import com.arena.core.facility.FacilityService;
import com.arena.core.repository.CustomerRepository;
import com.arena.core.training.AcademyAuthorization;
import com.arena.core.training.AcademyPlayArea;
import com.arena.core.training.AcademyPlayAreaRepository;
import com.arena.core.training.AcademySport;
import com.arena.core.training.AcademySportRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class RunningSessionService {
 @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.finance.FinanceCurrency financeCurrency;

  @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.publicclub.ClubCustomerService clubCustomers;
  @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.play.PlayEngine play;
  public void validatePublicWindow(Long academy,Long facility,LocalDateTime from,LocalDateTime to){assertWindowAvailable(academy,facility,from,to,null);}
  @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager trainingEm;
  private static final List<String> HISTORY_STATUSES = List.of("STOPPED", "UNCONFIRMED", "CANCELLED");
  private static final Duration LONG_RUNNING_WARNING = Duration.ofHours(9);
  private static final Duration LONG_RUNNING_LIMIT = Duration.ofHours(10);
  private final AcademyAuthorization authorization;
  private final AcademyPlayAreaRepository facilities;
  private final FacilityService facilityService;
  private final AcademySportRepository sports;
  private final AcademyRunningSessionRepository sessions;
  private final CustomerRepository customers;
  private final SessionCheckoutService checkout;

  public RunningSessionService(AcademyAuthorization authorization, AcademyPlayAreaRepository facilities,
      AcademySportRepository sports, AcademyRunningSessionRepository sessions, CustomerRepository customers,
      FacilityService facilityService,SessionCheckoutService checkout) {
    this.authorization = authorization; this.facilities = facilities; this.sports = sports;
    this.sessions = sessions; this.customers = customers;
    this.facilityService = facilityService;this.checkout=checkout;
  }

  public SessionView start(Jwt jwt, Start request) {
    var actor = authorization.actor(jwt);
    var facility = facilityService.requireEligibleLocked(jwt, actor.academyId(), request.facilityId());
    var sport = sport(actor.academyId(), facility.getSportId()); requireFloor(actor, sport.getId(), "SESSION_START");
    if (!supported(sport.getCatalogueCode())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    String customerMobile=null;if(request.mobile()!=null&&!request.mobile().isBlank()){com.arena.core.publicclub.ClubCustomerService.name(request.playerName());customerMobile=com.arena.core.publicclub.ClubCustomerService.checkinMobile(request.mobile());if(clubCustomers==null)throw new ArenaOpsException(ErrorCode.INVALID_STATE);}
    var now = now(actor.academyId());
    LocalDateTime plannedEnd=request.durationMinutes()==null?request.plannedEndAt():now.plusMinutes(request.durationMinutes());
    if (plannedEnd!=null && !plannedEnd.isAfter(now)) throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    // An actual running session always occupies its facility, even beyond its planned end.
    if (sessions.existsByAcademyIdAndFacilityIdAndStatus(actor.academyId(),facility.getId(),"STARTED")) throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
    boolean badminton="BADMINTON".equals(sport.getCatalogueCode());
    if(badminton&&plannedEnd!=null&&Duration.between(now,plannedEnd).toMinutes()>1440)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(plannedEnd==null){
      // An open walk-in may play until the next hold, while actual occupancy remains authoritative.
      assertNotCurrentlyReserved(actor.academyId(),facility.getId(),now);
    }else assertWindowAvailable(actor.academyId(),facility.getId(),now,plannedEnd,null);
    var session = new AcademyRunningSession();
    session.setAcademyId(actor.academyId());session.setSportId(sport.getId());session.setFacilityId(facility.getId());
    session.setStatus("STARTED");session.setStartedAt(now);session.setPlannedEndAt(plannedEnd);
    session.setRatePerHour(facility.getHourlyRate());session.setPlayerName(clean(request.playerName()));session.setStartedBy(actor.user().getUsername());
    if(play!=null&&(badminton||request.membershipId()!=null||!play.rules(actor.academyId(),sport.getId()).isEmpty()))play.capture(session,facility,now,badminton||request.membershipId()!=null?plannedEnd:null);
    session=sessions.saveAndFlush(stamp(session));
    if(request.membershipId()!=null&&play!=null){if(session.getPricingSnapshot()==null)play.capture(session,facility,now,plannedEnd);play.reserveCredits(session,request.membershipId(),now,plannedEnd,actor.user().getUsername());}
    session=sessions.saveAndFlush(stamp(session));
    if(customerMobile!=null)session.setCustomerId(clubCustomers.visit(actor.academyId(),request.playerName(),customerMobile,session.getId(),session.getStartedAt().atZone(zone(actor.academyId())).toInstant()));
    if(play!=null){play.beginUsage(session,actor.user().getUsername());if(request.customerId()!=null&&session.getCustomerId()!=null&&!request.customerId().equals(session.getCustomerId()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);play.customer(session,request.customerId()==null?session.getCustomerId():request.customerId());play.checkCredit(actor,session,session.getAgreedAmount(),request.creditApprovalReason());if(request.creditApprovalReason()!=null)checkout.event(actor,session,"CREDIT_APPROVAL",null,"customer="+session.getCustomerId()+";outstanding="+play.outstanding(actor.academyId(),session.getCustomerId())+";reason="+request.creditApprovalReason());}
    return view(session,facility,sport);
  }

  public SessionView reserve(Jwt jwt, Reserve request) {
    var actor = authorization.actor(jwt);
    var facility = facilityService.requireEligibleLocked(jwt,actor.academyId(),request.facilityId());
    var sport = sport(actor.academyId(),facility.getSportId());requireFloor(actor,sport.getId(),"MANAGE_BOOKINGS");
    if (!supported(sport.getCatalogueCode())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    var now=now(actor.academyId());
    if(request.reservedStart()==null || request.reservedEnd()==null || request.reservedStart().isBefore(now) || !request.reservedEnd().isAfter(request.reservedStart())) throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if("BADMINTON".equals(sport.getCatalogueCode())&&play!=null)play.grid(actor.academyId(),sport.getId(),request.reservedStart(),request.reservedEnd());
    assertWindowAvailable(actor.academyId(),facility.getId(),request.reservedStart(),request.reservedEnd(),null);
    var session=new AcademyRunningSession();session.setAcademyId(actor.academyId());session.setSportId(sport.getId());session.setFacilityId(facility.getId());
    session.setStatus("RESERVED");session.setStartedAt(now);session.setReservedStart(request.reservedStart());session.setReservedEnd(request.reservedEnd());
    session.setRatePerHour(facility.getHourlyRate());session.setPlayerName(clean(request.playerName()));session.setStartedBy(actor.user().getUsername());
    if(play!=null){play.customer(session,request.customerId());play.checkCredit(actor,session,BigDecimal.ZERO,null);}
    if(play!=null&&("BADMINTON".equals(sport.getCatalogueCode())||request.membershipId()!=null||!play.rules(actor.academyId(),sport.getId()).isEmpty()))play.capture(session,facility,request.reservedStart(),"BADMINTON".equals(sport.getCatalogueCode())||request.membershipId()!=null?request.reservedEnd():null);
    session=sessions.saveAndFlush(stamp(session));
    if(request.membershipId()!=null&&play!=null){if(session.getPricingSnapshot()==null)play.capture(session,facility,request.reservedStart(),request.reservedEnd());play.reserveCredits(session,request.membershipId(),request.reservedStart(),request.reservedEnd(),actor.user().getUsername());}
    if(play!=null){if(session.getAgreedAmount()==null)session.setAgreedAmount(com.arena.core.play.PlayPricing.price(play.snapshot(facility),request.reservedStart(),request.reservedEnd()).amount());session.setRequiredAdvance(play.requiredAdvance(session));if(session.getRequiredAdvance().signum()>0)session.setPaymentDueAt(now.plusMinutes(play.settings(actor.academyId(),sport.getId()).getPaymentHoldMinutes()));}
    if(request.quotedAmount()!=null&&session.getAgreedAmount().compareTo(request.quotedAmount())!=0)throw new ArenaOpsException(ErrorCode.PRICE_CHANGED);
    return view(sessions.saveAndFlush(stamp(session)),facility,sport);
  }

  private void assertNotCurrentlyReserved(Long academy,Long facility,LocalDateTime now){
    for(var other:sessions.findByAcademyIdAndFacilityIdAndStatusIn(academy,facility,List.of("RESERVED","STARTED")))
      if("STARTED".equals(other.getStatus())||(!other.getReservedStart().isAfter(now)&&other.getReservedEnd().isAfter(now)))throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
  }

  public SessionView extend(Jwt jwt,Long id,LocalDateTime end){
    var actor=authorization.actor(jwt);var session=lockedSession(id,actor.academyId());requireFloor(actor,session.getSportId(),"SESSION_STOP");
    var facility=facilityService.requireEligibleLocked(jwt,actor.academyId(),session.getFacilityId());
    if(!"STARTED".equals(session.getStatus())||end==null||!end.isAfter(now(actor.academyId()))||(session.getPlannedEndAt()!=null&&!end.isAfter(session.getPlannedEndAt())))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    assertWindowAvailable(actor.academyId(),facility.getId(),now(actor.academyId()),end,id);
    if(play!=null&&session.getPricingSnapshot()!=null){
      var from=session.getPlannedEndAt()==null?session.getStartedAt():session.getPlannedEndAt();
      var extra=play.usagePrice(session,from,end);
      play.checkCredit(actor,session,extra,null);session.setAgreedAmount(zero(session.getAgreedAmount()).add(extra));session.setSessionType("FIXED");
      if(session.getMembershipId()!=null){var m=play.membership(actor.academyId(),session.getMembershipId());if("CREDIT".equals(m.getType()))play.reserveCredits(session,m.getId(),from,end,actor.user().getUsername());}
    }
    session.setPlannedEndAt(end);checkout.event(actor,session,"EXTENDED",null,"plannedEnd="+end+";agreed="+session.getAgreedAmount());return view(sessions.saveAndFlush(stamp(session)),facility,sport(actor.academyId(),session.getSportId()));
  }

  public SessionView modifyReservation(Jwt jwt,Long id,Reserve request){
    var actor=authorization.actor(jwt);if(!actor.operations())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);var s=lockedSession(id,actor.academyId());if(s.getTrainingBatchId()!=null)throw new ArenaOpsException(ErrorCode.INVALID_STATE);requireOperator(actor,s.getSportId());
    if(play!=null&&!play.settings(actor.academyId(),s.getSportId()).isReschedulingAllowed())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    if(!"RESERVED".equals(s.getStatus())||!java.util.Objects.equals(s.getFacilityId(),request.facilityId()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    var f=facilityService.requireEligibleLocked(jwt,actor.academyId(),s.getFacilityId());
    if(request.reservedStart()==null||request.reservedStart().isBefore(now(actor.academyId()))||request.reservedEnd()==null||!request.reservedEnd().isAfter(request.reservedStart()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(play!=null&&s.getPricingSnapshot()!=null)play.grid(actor.academyId(),s.getSportId(),request.reservedStart(),request.reservedEnd());
    assertWindowAvailable(actor.academyId(),f.getId(),request.reservedStart(),request.reservedEnd(),id);
    checkout.event(actor,s,"RESERVATION_MODIFIED",null,"original="+s.getReservedStart()+"/"+s.getReservedEnd()+";from="+request.reservedStart()+";to="+request.reservedEnd());
    s.setReservedStart(request.reservedStart());s.setReservedEnd(request.reservedEnd());s.setPlayerName(clean(request.playerName()));
    if(play!=null&&s.getMembershipId()==null){s.setCustomerId(null);play.customer(s,request.customerId());}
    if(play!=null){play.capture(s,f,request.reservedStart(),request.reservedEnd());if(request.quotedAmount()!=null&&s.getAgreedAmount().compareTo(request.quotedAmount())!=0)throw new ArenaOpsException(ErrorCode.PRICE_CHANGED);}
    if(play!=null&&s.getMembershipId()!=null){var m=play.membership(actor.academyId(),s.getMembershipId());if("CREDIT".equals(m.getType())){play.release(s,false,actor.user().getUsername());play.reserveCredits(s,m.getId(),request.reservedStart(),request.reservedEnd(),actor.user().getUsername());}else{if(request.reservedStart().toLocalDate().isBefore(m.getStartsOn())||request.reservedEnd().toLocalDate().isAfter(m.getEndsOn()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);s.setMembershipCoveredAmount(s.getAgreedAmount());}}
    if(play!=null){play.priceReductionRefund(s,now(actor.academyId()),actor.user().getUsername());s.setRequiredAdvance(play.requiredAdvance(s));if(s.getPaidAmount().compareTo(s.getRequiredAdvance())<0)s.setPaymentDueAt(now(actor.academyId()).plusMinutes(play.settings(actor.academyId(),s.getSportId()).getPaymentHoldMinutes()));}
    return view(sessions.saveAndFlush(stamp(s)),f,sport(actor.academyId(),s.getSportId()));
  }

  private void assertWindowAvailable(Long academy,Long facility,LocalDateTime from,LocalDateTime to,Long excluded) {
    if (!windowAvailable(academy,facility,from,to,excluded)) throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
  }

  /** Same half-open interval check for search and locked reservation writes. */
  public boolean windowAvailable(Long academy,Long facility,LocalDateTime from,LocalDateTime to,Long excluded) {
    return trainingWindowAvailable(academy,facility,from,to,excluded,null);
  }
  public boolean trainingWindowAvailable(Long academy,Long facility,LocalDateTime from,LocalDateTime to,Long excluded,Long excludedBatch) {
    if(trainingEm!=null){
     var f=facilities.findById(facility).orElse(null);if(f==null||!academy.equals(f.getAcademyId())||!f.isActive())return false;
     var horizon=to==null?from.plusDays(7):to;
     if(java.time.Duration.between(from,horizon).toDays()>740)return false;
     for(var b:trainingEm.createQuery("from TrainingBatch where academyId=:a and status='ACTIVE'",com.arena.core.training.TrainingBatch.class).setParameter("a",academy).getResultList()){
      if(java.util.Objects.equals(b.getId(),excludedBatch))continue;
      for(var rule:trainingEm.createQuery("from BatchSchedule where batchId=:b and active=true",com.arena.core.training.BatchSchedule.class).setParameter("b",b.getId()).getResultList()){
       if(!(rule.getFacilityIds().isEmpty()?b.getFacilityIds():rule.getFacilityIds()).contains(facility))continue;
       var ruleFrom=from.toLocalDate();if(b.getStartDate().isAfter(ruleFrom))ruleFrom=b.getStartDate();if(rule.getEffectiveFrom().isAfter(ruleFrom))ruleFrom=rule.getEffectiveFrom();
       var ruleHorizon=to==null?ruleFrom.plusYears(2).atTime(23,59):horizon;if(b.getEndDate()!=null&&b.getEndDate().isBefore(ruleHorizon.toLocalDate()))ruleHorizon=b.getEndDate().atTime(23,59);if(rule.getEffectiveTo()!=null&&rule.getEffectiveTo().isBefore(ruleHorizon.toLocalDate()))ruleHorizon=rule.getEffectiveTo().atTime(23,59);
       for(var day=ruleFrom;!day.isAfter(ruleHorizon.toLocalDate());day=day.plusDays(1)){
        if(day.isBefore(b.getStartDate())||b.getEndDate()!=null&&day.isAfter(b.getEndDate())||day.getDayOfWeek().getValue()!=rule.getDayOfWeek()||day.isBefore(rule.getEffectiveFrom())||rule.getEffectiveTo()!=null&&day.isAfter(rule.getEffectiveTo()))continue;
        if(trainingEm.createQuery("select count(h) from TrainingHoliday h where h.academyId=:a and h.startsOn<=:d and h.endsOn>=:d and (h.batchId is null or h.batchId=:b) and (h.sportId is null or h.sportId=:sport)",Long.class).setParameter("a",academy).setParameter("d",day).setParameter("b",b.getId()).setParameter("sport",b.getSportId()).getSingleResult()>0)continue;
        var existing=trainingEm.createQuery("from TrainingSession where academyId=:a and batchId=:b and sessionDate=:d and startTime=:t",com.arena.core.training.TrainingSession.class).setParameter("a",academy).setParameter("b",b.getId()).setParameter("d",day).setParameter("t",rule.getStartTime()).getResultStream().findFirst().orElse(null);
        if(existing!=null&&("CANCELLED".equals(existing.getStatus())||existing.isAssignmentException()&&!existing.getFacilityIds().contains(facility)))continue;
        if(day.atTime(rule.getStartTime()).isBefore(ruleHorizon)&&day.atTime(rule.getEndTime()).isAfter(from))return false;
       }
      }
     }
    }
    for(var other:sessions.findByAcademyIdAndFacilityIdAndStatusIn(academy,facility,List.of("RESERVED","STARTED"))) {
      if(excludedBatch!=null&&excludedBatch.equals(other.getTrainingBatchId()))continue;
      if(excluded!=null && java.util.Objects.equals(other.getId(),excluded))continue;
      if("STARTED".equals(other.getStatus())&&!from.isAfter(now(academy)))return false;
      var start="RESERVED".equals(other.getStatus())?other.getReservedStart():other.getStartedAt();
      var end="RESERVED".equals(other.getStatus())?other.getReservedEnd():other.getPlannedEndAt();
      if(start==null || ((to==null || start.isBefore(to)) && (end==null || end.isAfter(from))))return false;
    }
    return true;
  }

  public SessionView startReserved(Jwt jwt, Long id) {
    var actor = authorization.actor(jwt);
    var session = lockedSession(id, actor.academyId());
    if(session.getTrainingBatchId()!=null||java.util.Set.of("MAINTENANCE","BLOCKED").contains(java.util.Objects.toString(session.getSessionType(),"")))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    requireFloor(actor, session.getSportId(), "SESSION_START");
    if (!"RESERVED".equals(session.getStatus())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    var facility = facilityService.requireEligibleLocked(jwt, actor.academyId(), session.getFacilityId());
    if (sessions.existsByAcademyIdAndFacilityIdAndStatus(actor.academyId(), facility.getId(), "STARTED")) throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
    var now=now(actor.academyId());
    if(session.getReservedStart()==null || now.isBefore(session.getReservedStart()) || !now.isBefore(session.getReservedEnd())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    assertWindowAvailable(actor.academyId(),facility.getId(),now,session.getReservedEnd(),session.getId());
    if(play!=null){if(session.getPaidAmount().compareTo(session.getRequiredAdvance())<0)throw new ArenaOpsException(ErrorCode.INVALID_STATE);play.checkCredit(actor,session,session.getAgreedAmount(),null);}
    session.setPlannedEndAt(session.getReservedEnd());
    session.setStatus("STARTED"); session.setStartedAt(now);
    session.setStartedBy(actor.user().getUsername()); if(session.getPricingSnapshot()==null)session.setRatePerHour(facility.getHourlyRate());
    if(clubCustomers!=null)clubCustomers.reservedStarted(actor,session);
    if(play!=null)play.beginUsage(session,actor.user().getUsername());
    return view(sessions.saveAndFlush(stamp(session)), facility, sport(actor.academyId(), session.getSportId()));
  }

  public SessionView cancelReservation(Jwt jwt, Long id) {
    var actor = authorization.actor(jwt);
    if(!actor.operations())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    var session = lockedSession(id, actor.academyId());
    if(session.getTrainingBatchId()!=null||java.util.Set.of("MAINTENANCE","BLOCKED").contains(java.util.Objects.toString(session.getSessionType(),"")))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    requireOperator(actor, session.getSportId());
    if (!"RESERVED".equals(session.getStatus())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    if(play!=null){play.release(session,false,actor.user().getUsername());play.refundObligation(session,now(actor.academyId()),actor.user().getUsername(),"CANCELLATION");}
    session.setStatus("CANCELLED"); session.setStopType("RESERVATION_CANCEL");
    session.setEndedAt(session.getStartedAt()); session.setStoppedAt(now(actor.academyId()));
    session.setStoppedBy(actor.user().getUsername()); session.setTotalAmount(BigDecimal.ZERO);
    return view(sessions.saveAndFlush(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  public SessionView cancelActive(Jwt jwt, Long id) {
    var actor = authorization.actor(jwt);
    var session = lockedSession(id, actor.academyId());
    if(session.getTrainingBatchId()!=null||java.util.Set.of("MAINTENANCE","BLOCKED").contains(java.util.Objects.toString(session.getSessionType(),"")))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    requireFloor(actor, session.getSportId(), "SESSION_STOP");
    if (!"STARTED".equals(session.getStatus())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    cancelWithoutCharge(session, now(actor.academyId()), "MANUAL_CANCEL", actor.user().getUsername());
    return view(sessions.saveAndFlush(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  public SessionView decideLongRunning(Jwt jwt, Long id, boolean approve) {
    var actor = authorization.actor(jwt);
    var session = lockedSession(id, actor.academyId());
    if(session.getTrainingBatchId()!=null||java.util.Set.of("MAINTENANCE","BLOCKED").contains(java.util.Objects.toString(session.getSessionType(),"")))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    if (!actor.owner() && !actor.roles().contains("STAFF")) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    requireOperator(actor, session.getSportId());
    if (!"STARTED".equals(session.getStatus()) || manuallyCompleted(session) || session.getLongRunningApprovedAt() != null)
      throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    LocalDateTime now = now(actor.academyId());
    if (now.isBefore(session.getStartedAt().plus(LONG_RUNNING_WARNING))) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    if (!now.isBefore(session.getStartedAt().plus(LONG_RUNNING_LIMIT))) {
      cancelWithoutCharge(session, now, "LONG_RUNNING_TIMEOUT", null);
    } else if (approve) {
      session.setLongRunningApprovedAt(now);
      session.setLongRunningApprovedBy(actor.user().getUsername());
    } else {
      cancelWithoutCharge(session, now, "LONG_REJECTED", actor.user().getUsername());
    }
    return view(sessions.saveAndFlush(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  public void expireLongRunningSessions() {
    for (var candidate : sessions.findByStatus("STARTED")) {
      var session = sessions.findByIdAndAcademyIdForUpdate(candidate.getId(), candidate.getAcademyId()).orElse(null);
      if (session == null || !"STARTED".equals(session.getStatus()) || session.getLongRunningApprovedAt() != null) continue;
      LocalDateTime now = now(session.getAcademyId());
      if (manuallyCompleted(session)) continue;
      if (!now.isBefore(session.getStartedAt().plus(LONG_RUNNING_LIMIT))) {
        cancelWithoutCharge(session, now, "LONG_RUNNING_TIMEOUT", null);
        sessions.save(stamp(session));
      }
    }
  }

  private void cancelWithoutCharge(AcademyRunningSession session, LocalDateTime now, String reason, String stoppedBy) {
    if(zero(session.getPaidAmount()).signum()>0)throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    if(play!=null)play.release(session,false,stoppedBy);
    applyOpenPause(session, now);
    session.setStatus("CANCELLED");
    session.setStopType(reason);
    session.setEndedAt(now);
    session.setStoppedAt(now);
    session.setStoppedBy(stoppedBy);
    session.setOriginalAmount(BigDecimal.ZERO);
    session.setTotalAmount(BigDecimal.ZERO);
    session.setPaidAmount(BigDecimal.ZERO);
    if(play!=null)play.endUsage(session,now);
  }

  public SessionView stop(Jwt jwt, Long id, Stop request) {
    var actor = authorization.actor(jwt);
    AcademyRunningSession session = lockedSession(id, actor.academyId());
    requireFloor(actor, session.getSportId(), "SESSION_STOP");
    // Collecting at stop needs payment authority; without it the bill stays unsettled for an authorized collector.
    if(request.paidAmount()!=null&&request.paidAmount().signum()>0&&!actor.can("COLLECT_PAYMENTS"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    if (!"STARTED".equals(session.getStatus())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    LocalDateTime now=now(actor.academyId());
    if(request.manualDurationMinutes()!=null)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    var quote=checkout.consume(actor,session,request.quoteToken(),now);
    var endedAt=quote.getCapturedAt();applyOpenPause(session,endedAt);
    session.setStoppedAt(now);session.setEndedAt(endedAt);session.setStoppedBy(actor.user().getUsername());
    var code=sportCode(session);var paid=checkout.money(request.paidAmount(),code);
    if((request.quickStop()||request.markUnsettled())&&paid.signum()>0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(!request.quickStop()&&quote.getBillableSeconds()<60&&session.getAgreedAmount()==null&&zero(session.getPaidAmount()).signum()==0){
      if(paid.signum()>0||zero(request.discountAmount()).signum()>0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
      session.setStatus("CANCELLED");session.setStopType("IGNORED_SHORT");session.setOriginalAmount(BigDecimal.ZERO);session.setTotalAmount(BigDecimal.ZERO);session.setPaidAmount(BigDecimal.ZERO);
    }else{
      session.setOriginalAmount(quote.getOriginalAmount());session.setTotalAmount(quote.getOriginalAmount());
      checkout.discount(actor,session,request.discountAmount(),request.discountReason(),request.quickStop()||request.markUnsettled()?BigDecimal.ZERO:paid);
      BigDecimal received=zero(session.getPaidAmount());BigDecimal newCollection=request.quickStop()||request.markUnsettled()?BigDecimal.ZERO:paid;
      checkout.collect(actor,session,received.add(newCollection),code,request.method(),request.reference());
      boolean unsettled=request.quickStop()||request.markUnsettled();
      session.setStatus(unsettled?"UNCONFIRMED":"STOPPED");session.setStopType(request.quickStop()?"QUICK":request.markUnsettled()?"UNSETTLED":"AUTO");
    }
    if(play!=null){play.release(session,!"CANCELLED".equals(session.getStatus()),actor.user().getUsername());play.endUsage(session,endedAt);}
    checkout.event(actor,session,"STOPPED",null,"quotedAt="+endedAt+";confirmedAt="+now+";gross="+session.getOriginalAmount()+";net="+session.getTotalAmount());
    return view(sessions.save(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  public SessionCheckoutContracts.Quote stopQuote(Jwt jwt,Long id){
    var a=authorization.actor(jwt);var session=lockedSession(id,a.academyId());requireFloor(a,session.getSportId(),"SESSION_STOP");
    if(!"STARTED".equals(session.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    var captured=now(a.academyId()).truncatedTo(java.time.temporal.ChronoUnit.MICROS);long seconds=billableSeconds(session,captured);
    long paused=Math.max(session.getTotalPausedSeconds()==null?0:session.getTotalPausedSeconds(),0)+(session.getPausedAt()==null?0:Math.max(Duration.between(session.getPausedAt(),captured).getSeconds(),0));
    return checkout.issue(a,session,captured,seconds,paused,charge(session,captured,seconds,sportCode(session)));
  }
  public void cancelQuote(Jwt jwt,Long id,String token){var a=authorization.actor(jwt);var session=lockedSession(id,a.academyId());requireFloor(a,session.getSportId(),"SESSION_STOP");checkout.cancel(a,session,token);}

  public SessionView pause(Jwt jwt, Long id) {
    var actor = authorization.actor(jwt);
    AcademyRunningSession session = lockedSession(id, actor.academyId());
    requireFloor(actor, session.getSportId(), "SESSION_PAUSE");
    if (!"STARTED".equals(session.getStatus()) || session.getPricingSnapshot()!=null || session.getPausedAt() != null) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    session.setPausedAt(now(actor.academyId()));checkout.event(actor,session,"PAUSED",null,null);
    return view(sessions.save(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  public SessionView resume(Jwt jwt, Long id) {
    var actor = authorization.actor(jwt);
    AcademyRunningSession session = lockedSession(id, actor.academyId());
    requireFloor(actor, session.getSportId(), "SESSION_PAUSE");
    if (!"STARTED".equals(session.getStatus()) || session.getPausedAt() == null) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    applyOpenPause(session, now(actor.academyId()));checkout.event(actor,session,"RESUMED",null,null);
    return view(sessions.save(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  public SessionView settle(Jwt jwt, Long id, BigDecimal paidAmount) {return settle(jwt,id,paidAmount,null,null);}
  public SessionView settle(Jwt jwt, Long id, BigDecimal paidAmount,String method,String reference) {
    var actor = authorization.actor(jwt);
    AcademyRunningSession session = lockedSession(id, actor.academyId());
    requireFloor(actor, session.getSportId(), "COLLECT_PAYMENTS");
    if (!"UNCONFIRMED".equals(session.getStatus()) && !("STOPPED".equals(session.getStatus()) && zero(session.getTotalAmount()).compareTo(zero(session.getPaidAmount())) > 0)) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    BigDecimal amount=paidAmount==null?session.getTotalAmount():paidAmount;
    if(play!=null&&!play.settings(actor.academyId(),session.getSportId()).isPartialSettlementAllowed()&&amount.compareTo(session.getTotalAmount())<0)throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    checkout.collect(actor,session,amount,sportCode(session),method,reference);
    session.setStatus(session.getPaidAmount().compareTo(zero(session.getTotalAmount()))<0?"UNCONFIRMED":"STOPPED");session.setStopType("SETTLED");
    // The collector is recorded on the payment and audit event; keep who actually stopped the session.
    if(session.getStoppedBy()==null)session.setStoppedBy(actor.user().getUsername());
    return view(sessions.save(stamp(session)), facility(actor.academyId(), session.getFacilityId()), sport(actor.academyId(), session.getSportId()));
  }

  private void expireReservations(Long academyId) {
    var now=now(academyId);
    for(var held:sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(academyId,"RESERVED")) {
      if(held.getReservedEnd()!=null && !held.getReservedEnd().isAfter(now)) {
        if(play!=null){play.release(held,false,"SYSTEM_EXPIRY");play.refundObligation(held,now,"SYSTEM","RESERVATION_EXPIRED");}
        held.setStatus("CANCELLED");held.setStopType("RESERVATION_EXPIRED");held.setEndedAt(held.getStartedAt());held.setStoppedAt(now);held.setTotalAmount(BigDecimal.ZERO);sessions.save(stamp(held));
      }
    }
  }

  /** Current occupancy/pricing only: no history, unsettled bills or daily ledgers. */
  public record LiveSnapshot(List<SessionView> running,List<SessionView> reserved,List<FacilityOption> facilities) {}
  public LiveSnapshot liveSnapshot(Jwt jwt) {
    var actor=authorization.actor(jwt);Long academyId=actor.academyId();expireReservations(academyId);
    var active=sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(academyId,"STARTED").stream().filter(v->canOperateSport(actor,v.getSportId())).map(this::view).toList();
    var reserved=sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(academyId,"RESERVED").stream().filter(v->v.getReservedEnd()==null||v.getReservedEnd().isAfter(now(academyId))).filter(v->canOperateSport(actor,v.getSportId())).map(this::view).toList();
    var areas=facilities.findByAcademyIdOrderByName(academyId).stream().filter(v->canOperateSport(actor,v.getSportId())).toList();
    return new LiveSnapshot(active,reserved,facilityOptions(actor,academyId,areas,active,reserved));
  }
  private List<FacilityOption> facilityOptions(AcademyAuthorization.Actor actor,Long academyId,List<AcademyPlayArea> academyFacilities,List<SessionView> active,List<SessionView> reserved) {
    return academyFacilities.stream().map(facility -> {
      AcademySport sport = sport(academyId, facility.getSportId());
      boolean eligible = canOperateSport(actor, sport.getId()) && facility.isActive() && sport.isActive() && sport.isSessions() && facility.getFacilityType() != null
        && facility.getHourlyRate() != null && facility.getHourlyRate().signum() > 0 && supported(sport.getCatalogueCode());
      boolean inUse = java.util.stream.Stream.concat(active.stream(), reserved.stream().filter(session -> session.reservedStart()==null || !session.reservedStart().isAfter(now(academyId)))).anyMatch(session -> session.facilityId().equals(facility.getId()));
      return new FacilityOption(facility.getId(), sport.getId(), sport.getCatalogueCode(), sport.getName(), facility.getCode(),
        facility.getDisplayName() == null ? facility.getCode() : facility.getDisplayName(), facility.getFacilityType(),
        facility.isActive(), facility.getHourlyRate(), facility.getFrameRate(), facility.getFacilityType() != null
          && facility.getHourlyRate() != null, eligible && !inUse,facility.getSurfaceType());
    }).toList();
  }

  public LocalDateTime operationalDeadline(AcademyRunningSession session){return session.getLongRunningApprovedAt()==null&&session.getPricingSnapshot()==null?session.getStartedAt().plus(LONG_RUNNING_LIMIT):null;}
  /** Existing authoritative session projection reused by the on-demand operations panel. */
  public SessionView operationalView(Jwt jwt,Long id){var a=authorization.actor(jwt);var s=sessions.findByIdAndAcademyId(id,a.academyId()).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));requireFloor(a,s.getSportId(),"VIEW_BILLS");return view(s,facility(a.academyId(),s.getFacilityId()),sport(a.academyId(),s.getSportId()));}
  public Dashboard dashboard(Jwt jwt) {
    var actor = authorization.actor(jwt);
    Long academyId = actor.academyId();
    expireReservations(academyId);
    List<SessionView> active = sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(academyId, "STARTED").stream()
      .filter(session -> canOperateSport(actor, session.getSportId())).map(this::view).toList();
    List<SessionView> reserved = sessions.findByAcademyIdAndStatusOrderByStartedAtAsc(academyId, "RESERVED").stream()
      .filter(session -> session.getReservedEnd()==null || session.getReservedEnd().isAfter(now(academyId)))
      .filter(session -> canOperateSport(actor, session.getSportId())).map(this::view).toList();
    // Unsettled bills are shared operational work; they are listed only for users allowed to see them.
    List<SessionView> unsettled = !actor.can("VIEW_UNSETTLED")?List.of():sessions.findUnsettled(academyId).stream()
      .filter(session -> canOperateSport(actor, session.getSportId())).map(this::view).toList();
    List<SessionView> recent = sessions.findTop100ByAcademyIdAndStatusInOrderByStartedAtDescIdDesc(academyId, HISTORY_STATUSES).stream()
      .filter(session -> canOperateSport(actor, session.getSportId())).map(this::view).toList();
    List<AcademyPlayArea> academyFacilities = facilities.findByAcademyIdOrderByName(academyId).stream()
      .filter(facility -> canOperateSport(actor, facility.getSportId())).toList();
    List<FacilityOption> configured=facilityOptions(actor,academyId,academyFacilities,active,reserved);
    List<AcademySport> academySports = sports.findByAcademyIdOrderByName(academyId).stream()
      .filter(AcademySport::isActive).filter(sport -> canOperateSport(actor, sport.getId())).toList();
    Map<Long, Long> activeFacilityCounts = academyFacilities.stream().filter(AcademyPlayArea::isActive)
      .collect(Collectors.groupingBy(AcademyPlayArea::getSportId, Collectors.counting()));
    Set<Long> occupiedFacilityIds = active.stream().map(SessionView::facilityId).collect(Collectors.toSet());
    Map<Long, Long> occupiedFacilityCounts = academyFacilities.stream()
      .filter(AcademyPlayArea::isActive).filter(facility -> occupiedFacilityIds.contains(facility.getId()))
      .collect(Collectors.groupingBy(AcademyPlayArea::getSportId, Collectors.counting()));
    Map<Long, Long> availableFacilityCounts = configured.stream().filter(FacilityOption::available)
      .collect(Collectors.groupingBy(FacilityOption::sportId, Collectors.counting()));
    List<FacilitySummary> facilitySummary = academySports.stream().map(sport -> new FacilitySummary(
      sport.getId(), sport.getCatalogueCode(), sport.getName(), activeFacilityCounts.getOrDefault(sport.getId(), 0L),
      occupiedFacilityCounts.getOrDefault(sport.getId(), 0L), availableFacilityCounts.getOrDefault(sport.getId(), 0L))).toList();
    LocalDateTime start = LocalDate.now(zone(academyId)).atStartOfDay();
    LocalDateTime end = start.plusDays(1);
    Map<Long, AcademyRunningSessionRepository.DailyCollectionTotals> collections = sessions.dailyCollections(academyId, start, end).stream()
      .filter(value -> canOperateSport(actor, value.getSportId()))
      .collect(Collectors.toMap(AcademyRunningSessionRepository.DailyCollectionTotals::getSportId, Function.identity()));
    List<DailyCollection> collectionsBySport = new ArrayList<>();
    for (AcademySport sport : academySports) {
      var totals = collections.remove(sport.getId());
      BigDecimal charged = totals == null ? BigDecimal.ZERO : zero(totals.getCharged());
      BigDecimal collected = totals == null ? BigDecimal.ZERO : zero(totals.getCollected());
      collectionsBySport.add(new DailyCollection(sport.getId(), sport.getCatalogueCode(), sport.getName(),
          charged, collected, charged.subtract(collected).max(BigDecimal.ZERO)));
    }
    collections.values().forEach(totals -> {
      BigDecimal charged = zero(totals.getCharged());
      BigDecimal collected = zero(totals.getCollected());
      collectionsBySport.add(new DailyCollection(totals.getSportId(), totals.getSportCode(), totals.getSportName(),
          charged, collected, charged.subtract(collected).max(BigDecimal.ZERO)));
    });
    BigDecimal charges = collectionsBySport.stream().map(DailyCollection::charged).reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal collected = collectionsBySport.stream().map(DailyCollection::collected).reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal current = active.stream().map(SessionView::currentAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
    // Accrual charges and current debt differ from actual dated cash collections.
    var actual=checkout.todayPayments(academyId,start.toLocalDate());
    var cashBySport=new java.util.HashMap<Long,BigDecimal>();
    for(var payment:actual){sessions.findByIdAndAcademyId(payment.getSessionId(),academyId).ifPresent(value->cashBySport.merge(value.getSportId(),payment.getAmount(),BigDecimal::add));}
    var debtBySport=new java.util.HashMap<Long,BigDecimal>();for(var value:unsettled)debtBySport.merge(value.sportId(),value.outstandingAmount(),BigDecimal::add);
    var datedCollections=collectionsBySport.stream().map(v->new DailyCollection(v.sportId(),v.sport(),v.sportName(),v.charged(),cashBySport.getOrDefault(v.sportId(),BigDecimal.ZERO),debtBySport.getOrDefault(v.sportId(),BigDecimal.ZERO))).toList();
    collected=actual.stream().map(com.arena.core.billing.AcademyPayment::getAmount).reduce(BigDecimal.ZERO,BigDecimal::add);
    var debt=unsettled.stream().map(SessionView::outstandingAmount).reduce(BigDecimal.ZERO,BigDecimal::add);
    if(!checkout.financial(actor))return new Dashboard(active.stream().map(v->actor.can("VIEW_BILLS")?v:redact(v,actor)).toList(),recent.stream().map(v->redact(v,actor)).toList(),configured,null,null,null,null,facilitySummary,List.of(),reserved,unsettled);
    return new Dashboard(active,recent,configured,current,charges,collected,debt,facilitySummary,datedCollections,reserved,unsettled);
  }

  /** Today's session collections by the signed-in collector (cash/UPI/other). Other collectors are included only
   *  with TEAM_COLLECTIONS. Uses recorded payments only; never business revenue, profit or analytics. */
  public Map<String,Object> collections(Jwt jwt){
    var actor=authorization.actor(jwt);
    if(!actor.can("COLLECT_PAYMENTS")&&!actor.can("TEAM_COLLECTIONS"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    var day=LocalDate.now(zone(actor.academyId()));
    var byCollector=new java.util.TreeMap<String,Map<String,BigDecimal>>();
    for(var p:checkout.todayPayments(actor.academyId(),day)){
      String method="CASH".equals(p.getMethod())?"cash":"UPI".equals(p.getMethod())?"upi":"other";
      var row=byCollector.computeIfAbsent(java.util.Objects.toString(p.getRecordedBy(),""),k->new java.util.LinkedHashMap<>(Map.of("cash",BigDecimal.ZERO,"upi",BigDecimal.ZERO,"other",BigDecimal.ZERO,"total",BigDecimal.ZERO)));
      row.merge(method,p.getAmount(),BigDecimal::add);row.merge("total",p.getAmount(),BigDecimal::add);
    }
    String me=actor.user().getUsername();
    var empty=Map.of("cash",BigDecimal.ZERO,"upi",BigDecimal.ZERO,"other",BigDecimal.ZERO,"total",BigDecimal.ZERO);
    var result=new java.util.LinkedHashMap<String,Object>();result.put("date",day);result.put("mine",byCollector.getOrDefault(me,empty));
    if(actor.can("TEAM_COLLECTIONS"))result.put("team",byCollector.entrySet().stream().map(e->{var r=new java.util.LinkedHashMap<String,Object>(e.getValue());r.put("collector",e.getKey());return r;}).toList());
    return result;
  }
  public org.springframework.data.domain.Page<SessionView> history(Jwt jwt,LocalDate from,LocalDate to,String status,String search,int page,int size) {
    var actor=authorization.actor(jwt);var today=LocalDate.now(zone(actor.academyId()));
    // Operational staff see today's business-day records unless the owner granted extended history.
    boolean extended=actor.can("HISTORY_EXTENDED");
    LocalDate begin=!extended?today:from==null?today.minusDays(29):from, finish=!extended?today:to==null?today:to;
    if(finish.isBefore(begin)||page<0||size<1||size>100|| (status!=null&&!status.isBlank()&&!HISTORY_STATUSES.contains(status)))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    var allowed=sports.findByAcademyIdOrderByName(actor.academyId()).stream().filter(s->canOperateSport(actor,s.getId())).map(AcademySport::getId).toList();
    org.springframework.data.jpa.domain.Specification<AcademyRunningSession> spec=(r,q,cb)->{
      var predicates=new ArrayList<jakarta.persistence.criteria.Predicate>();
      predicates.add(cb.equal(r.get("academyId"),actor.academyId()));predicates.add(r.get("sportId").in(allowed));
      predicates.add(r.get("status").in(status==null||status.isBlank()?HISTORY_STATUSES:List.of(status)));
      predicates.add(cb.greaterThanOrEqualTo(r.get("startedAt"),begin.atStartOfDay()));predicates.add(cb.lessThan(r.get("startedAt"),finish.plusDays(1).atStartOfDay()));
      if(search!=null&&!search.isBlank()) {
        String term="%"+search.strip().toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
        predicates.add(cb.like(cb.lower(r.get("playerName")),term,'\\'));
      }
      return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
    };
    return sessions.findAll(spec,org.springframework.data.domain.PageRequest.of(page,size,org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC,"startedAt","id"))).map(value->historyView(value,actor));
  }

  @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public byte[] historyWorkbook(Jwt jwt,LocalDate from,LocalDate to,String status,String search){
    var actor=authorization.actor(jwt);if(!actor.can("HISTORY_EXPORT"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);var rows=new ArrayList<SessionView>();
    org.springframework.data.domain.Page<SessionView> batch;int page=0;
    do{batch=history(jwt,from,to,status,search,page++,100);rows.addAll(batch.getContent());}while(batch.hasNext());
    return SessionHistoryWorkbook.write(rows,checkout.financial(actor));
  }
  private SessionView historyView(AcademyRunningSession s,AcademyAuthorization.Actor a){
    SessionView v=view(s);if(checkout.financial(a))return v;
    // History-only exception: original charge and coarse settlement state. Never operator-based financial access.
    return new SessionView(v.id(),v.facilityId(),v.facilityCode(),v.facilityName(),v.sportId(),v.sport(),v.facilityType(),v.status(),v.startedAt(),v.endedAt(),v.stoppedAt(),v.pausedAt(),v.durationSeconds(),v.totalPausedSeconds(),null,null,null,null,null,v.paymentStatus(),v.playerName(),v.startedBy(),v.stoppedBy(),v.stopType(),v.reservedStart(),v.reservedEnd(),v.plannedEndAt(),v.originalAmount(),null,null,null,null,null,null,false,v.catalogueCode(),v.playerMobile(),v.longRunningApprovalRequired(),v.longRunningDeadlineAt(),v.sessionType(),null,v.surfaceType(),v.seriesId(),v.membershipId(),null);
  }
  private SessionView redact(SessionView v,AcademyAuthorization.Actor a){
    // Session bills belong to the business: any operator with VIEW_BILLS sees them, whoever started or stopped the session.
    if(checkout.financial(a)||a.can("VIEW_BILLS")||java.util.Objects.equals(a.user().getUsername(),v.startedBy())||java.util.Objects.equals(a.user().getUsername(),v.stoppedBy()))return v;
    return new SessionView(v.id(),v.facilityId(),v.facilityCode(),v.facilityName(),v.sportId(),v.sport(),v.facilityType(),v.status(),v.startedAt(),v.endedAt(),v.stoppedAt(),v.pausedAt(),v.durationSeconds(),v.totalPausedSeconds(),null,null,null,null,null,null,v.playerName(),v.startedBy(),v.stoppedBy(),v.stopType(),v.reservedStart(),v.reservedEnd(),v.plannedEndAt(),null,null,null,null,null,null,null,false,v.catalogueCode(),v.playerMobile(),v.longRunningApprovalRequired(),v.longRunningDeadlineAt(),v.sessionType(),null,v.surfaceType(),v.seriesId(),v.membershipId(),null);
  }

  private SessionView view(AcademyRunningSession session) {
    return view(session, facility(session.getAcademyId(), session.getFacilityId()), sport(session.getAcademyId(), session.getSportId()));
  }

  private SessionView view(AcademyRunningSession session, AcademyPlayArea facility, AcademySport sport) {
    LocalDateTime end = session.getEndedAt() == null ? now(session.getAcademyId()) : session.getEndedAt();
    LocalDateTime longRunningDeadline = session.getStartedAt().plus(LONG_RUNNING_LIMIT);
    boolean approvalRequired = "STARTED".equals(session.getStatus()) && session.getLongRunningApprovedAt() == null
        && !end.isBefore(session.getStartedAt().plus(LONG_RUNNING_WARNING));
    long seconds = "RESERVED".equals(session.getStatus()) ? 0 : billableSeconds(session, end);
    BigDecimal current = "STARTED".equals(session.getStatus()) ? charge(session,end,seconds,sport.getCatalogueCode()) : zero(session.getTotalAmount());
    BigDecimal total = session.getTotalAmount(); BigDecimal paid = zero(session.getPaidAmount());
    BigDecimal outstanding = total == null ? BigDecimal.ZERO : total.subtract(paid).max(BigDecimal.ZERO);
    String paymentStatus = "RESERVED".equals(session.getStatus()) ? zero(session.getPaidAmount()).compareTo(zero(session.getRequiredAdvance()))<0?"ADVANCE_PENDING":zero(session.getPaidAmount()).signum()>0?"ADVANCE_RECEIVED":"NOT_DUE" : total == null ? "RUNNING" : outstanding.signum() == 0 ? "PAID" : paid.signum() > 0 ? "PARTIALLY_PAID" : "UNPAID";
    return new SessionView(session.getId(), facility.getId(), facility.getCode(),
        facility.getDisplayName() == null ? facility.getCode() : facility.getDisplayName(), sport.getId(), sport.getName(),
        facility.getFacilityType(), session.getStatus(), session.getStartedAt(), session.getEndedAt(), session.getStoppedAt(), session.getPausedAt(),
        seconds, session.getTotalPausedSeconds(), session.getRatePerHour(), current, total, paid, outstanding,
        paymentStatus, session.getPlayerName(), session.getStartedBy(), session.getStoppedBy(), session.getStopType(),session.getReservedStart(),session.getReservedEnd(),session.getPlannedEndAt(),session.getOriginalAmount()==null?total:session.getOriginalAmount(),zero(session.getApprovedDiscount()),zero(session.getRequestedDiscount()),session.getDiscountStatus(),session.getDiscountReason(),session.getDiscountRequestId(),total==null?"RUNNING":outstanding.signum()==0?"SETTLED":"UNSETTLED",true,sport.getCatalogueCode(),clubCustomers==null||!"STARTED".equals(session.getStatus())?null:clubCustomers.sessionMobile(session.getAcademyId(),session.getId()),approvalRequired && !"FIXED".equals(session.getSessionType()) && !"BADMINTON".equals(sport.getCatalogueCode()),longRunningDeadline,session.getSessionType(),session.getAgreedAmount(),facility.getSurfaceType(),session.getSeriesId(),session.getMembershipId(),play==null?null:play.billing(session,end,seconds));
  }

  private AcademyRunningSession lockedSession(Long id, Long academyId) {
    return sessions.findByIdAndAcademyIdForUpdate(id, academyId).orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
  }
  private AcademyPlayArea facility(Long academyId, Long id) { return facilities.findById(id).filter(value -> academyId.equals(value.getAcademyId())).orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND)); }
  private AcademySport sport(Long academyId, Long id) { return sports.findById(id).filter(value -> academyId.equals(value.getAcademyId())).orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND)); }
  /** Sport scope plus the floor permission for the action. Sessions belong to the business, so the original operator is never required. */
  public void requireFloor(AcademyAuthorization.Actor actor, Long sportId, String permission) {
    requireOperator(actor, sportId);
    if (!actor.can(permission)) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  }
  private void requireOperator(AcademyAuthorization.Actor actor, Long sportId) {
    if (!canOperateSport(actor, sportId)) throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  }
  public boolean canOperateSport(AcademyAuthorization.Actor actor, Long sportId) {
    if (actor.manager() || actor.roles().contains("STAFF")) return true;
    if (actor.membership() == null) return false;
    boolean coaching = actor.roles().contains("INSTRUCTOR") || "COACH".equals(actor.membership().getRole());
    return coaching && actor.permitted("FACILITY_OPERATIONS") && actor.membership().getSportIds().contains(sportId);
  }
  private LocalDateTime now(Long academyId) { return LocalDateTime.now(zone(academyId)); }
  private ZoneId zone(Long academyId) {
    return customers.findById(academyId).map(CustomerEntity::getTrainingTimezone).filter(value -> value != null && !value.isBlank())
        .map(value -> { try { return ZoneId.of(value); } catch (Exception ignored) { return ZoneId.of("Asia/Kolkata"); } }).orElse(ZoneId.of("Asia/Kolkata"));
  }
  private boolean supported(String code) { return "SNOOKER".equalsIgnoreCase(code) || "BADMINTON".equalsIgnoreCase(code); }
  private boolean manuallyCompleted(AcademyRunningSession session){return "FIXED".equals(session.getSessionType())||(session.getPricingSnapshot()!=null&&sports.findById(session.getSportId()).filter(s->s.getAcademyId().equals(session.getAcademyId())).map(s->"BADMINTON".equals(s.getCatalogueCode())).orElse(false));}
  private String sportCode(AcademyRunningSession session) { return sport(session.getAcademyId(), session.getSportId()).getCatalogueCode().toUpperCase(Locale.ROOT); }
  private long billableSeconds(AcademyRunningSession session, LocalDateTime end) {
    long elapsed = Math.max(Duration.between(session.getStartedAt(), end).getSeconds(), 0);
    long paused = Math.max(session.getTotalPausedSeconds() == null ? 0 : session.getTotalPausedSeconds(), 0);
    if (session.getPausedAt() != null) paused += Math.max(Duration.between(session.getPausedAt(), end).getSeconds(), 0);
    return Math.max(elapsed - paused, 0);
  }
  private BigDecimal charge(AcademyRunningSession session,LocalDateTime end,long seconds,String sport){
    var calculated=play==null?null:play.charge(session,end,seconds);return calculated==null?amount(session.getRatePerHour(),seconds,sport):"SNOOKER".equalsIgnoreCase(sport)?calculated.setScale(0,RoundingMode.DOWN):calculated;
  }
  private BigDecimal amount(BigDecimal rate, long seconds, String sport) {
    BigDecimal raw = rate.multiply(BigDecimal.valueOf(seconds)).divide(BigDecimal.valueOf(3600), 8, RoundingMode.HALF_UP).setScale(2, RoundingMode.HALF_UP);
    return "SNOOKER".equalsIgnoreCase(sport) ? raw.setScale(0, RoundingMode.DOWN) : raw;
  }
  private void applyOpenPause(AcademyRunningSession session, LocalDateTime resumedAt) {
    if (session.getPausedAt() == null) return;
    long paused = Math.max(Duration.between(session.getPausedAt(), resumedAt).getSeconds(), 0);
    session.setTotalPausedSeconds(Math.max(session.getTotalPausedSeconds() == null ? 0 : session.getTotalPausedSeconds(), 0) + paused);
    session.setPausedAt(null);
  }
  private BigDecimal zero(BigDecimal value) { return value == null ? BigDecimal.ZERO : value; }
  private String clean(String value) { return value == null || value.isBlank() ? null : value.strip(); }

 private AcademyRunningSession stamp(AcademyRunningSession s){if(financeCurrency!=null)financeCurrency.stamp(s);return s;}
}