package com.arena.core.training;
import com.arena.core.sessions.*;
import com.arena.core.exception.*;
import jakarta.persistence.*;
import java.time.*;import java.math.BigDecimal;import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;
/** Materializes training occurrences in the shared facility reservation ledger. */
@Service @lombok.RequiredArgsConstructor @Transactional
public class TrainingAllocations {
 private final EntityManager em;private final AcademyAuthorization auth;
 private final AcademyPlayAreaRepository facilities;private final BatchScheduleRepository schedules;
 private final AcademyRunningSessionRepository sessions;private final RunningSessionService availability;
 private final com.arena.core.repository.CustomerRepository customers;
 private ZoneId zone(Long academy){return ZoneId.of(customers.findById(academy).map(c->c.getTrainingTimezone()).filter(Objects::nonNull).orElse("Asia/Kolkata"));}
 public void sync(Jwt jwt,TrainingBatch b,LocalDate from){
  var a=auth.actor(jwt);if(!a.permitted("MANAGE_SCHEDULES")&&!a.permitted("MANAGE_BATCHES"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);if(!a.academyId().equals(b.getAcademyId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
  var now=LocalDateTime.now(zone(a.academyId()));if(from.isBefore(now.toLocalDate()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  // All paths hold the existing academy write lock, also serializing coach/facility edits.
  for(var old:em.createQuery("from AcademyRunningSession where academyId=:a and trainingBatchId=:b and status='RESERVED'",AcademyRunningSession.class).setParameter("a",a.academyId()).setParameter("b",b.getId()).getResultList())
   if(!old.getReservedStart().toLocalDate().isBefore(from)&&old.getReservedStart().isAfter(now)&&!exception(b,old.getReservedStart())){old.setStatus("CANCELLED");old.setStoppedAt(now);}
  em.flush();if(!"ACTIVE".equals(b.getStatus()))return;
  // Explicit bounded validity prevents an indefinitely unreserved future schedule.
  var config=em.find(AttendanceSettings.class,a.academyId());var horizon=from.plusDays(config==null?60:config.getGenerationDays());var until=b.getEndDate()==null||b.getEndDate().isAfter(horizon)?horizon:b.getEndDate();
  var entries=schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(b.getId());
  var allFacilities=new TreeSet<>(b.getFacilityIds());entries.forEach(e->allFacilities.addAll(e.getFacilityIds()));
  validateExistingFuture(b,entries,from);
  for(Long id:allFacilities){
   var f=facilities.findById(id).filter(v->v.getAcademyId().equals(a.academyId())&&v.getSportId().equals(b.getSportId())&&v.isActive()).orElseThrow(()->new ArenaOpsException(ErrorCode.INVALID_REQUEST));
   em.lock(f,LockModeType.PESSIMISTIC_WRITE);
   for(LocalDate date=from.isBefore(b.getStartDate())?b.getStartDate():from;!date.isAfter(until);date=date.plusDays(1))for(var s:entries){
    if(s.getDayOfWeek()!=date.getDayOfWeek().getValue()||s.getEffectiveFrom()!=null&&date.isBefore(s.getEffectiveFrom())||s.getEffectiveTo()!=null&&date.isAfter(s.getEffectiveTo()))continue;
    if(em.createQuery("select count(h) from TrainingHoliday h where h.academyId=:a and h.startsOn<=:d and h.endsOn>=:d and (h.batchId is null or h.batchId=:b) and (h.sportId is null or h.sportId=:sport)",Long.class).setParameter("a",a.academyId()).setParameter("d",date).setParameter("b",b.getId()).setParameter("sport",b.getSportId()).getSingleResult()>0)continue;
    if(!(s.getFacilityIds().isEmpty()?b.getFacilityIds():s.getFacilityIds()).contains(id))continue;
    var occurrence=em.createQuery("from TrainingSession where academyId=:a and batchId=:b and sessionDate=:d and startTime=:t",TrainingSession.class).setParameter("a",a.academyId()).setParameter("b",b.getId()).setParameter("d",date).setParameter("t",s.getStartTime()).getResultStream().findFirst().orElse(null);
    if(occurrence!=null&&("CANCELLED".equals(occurrence.getStatus())||occurrence.isAssignmentException()))continue;
    var start=date.atTime(s.getStartTime());var end=date.atTime(s.getEndTime());if(!start.isAfter(now))continue;
    if(!availability.trainingWindowAvailable(a.academyId(),id,start,end,null,b.getId()))throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
    var r=new AcademyRunningSession();r.setAcademyId(a.academyId());r.setSportId(b.getSportId());r.setFacilityId(id);r.setStatus("RESERVED");r.setStartedAt(now);r.setReservedStart(start);r.setReservedEnd(end);r.setPlayerName(RunningSessionContracts.playerLabel("Training · "+b.getName()));r.setStartedBy(a.user().getUsername());r.setRatePerHour(BigDecimal.ZERO);r.setTrainingBatchId(b.getId());r.setSessionType("TRAINING");sessions.saveAndFlush(r);
   }
  }
 }
 private boolean exception(TrainingBatch b,LocalDateTime start){return em.createQuery("select count(s) from TrainingSession s where s.academyId=:a and s.batchId=:b and s.sessionDate=:d and s.startTime=:t and s.assignmentException=true",Long.class).setParameter("a",b.getAcademyId()).setParameter("b",b.getId()).setParameter("d",start.toLocalDate()).setParameter("t",start.toLocalTime()).getSingleResult()>0;}

 private void validateExistingFuture(TrainingBatch b,List<BatchSchedule> entries,LocalDate from){
  for(var rule:entries)for(var facility:rule.getFacilityIds().isEmpty()?b.getFacilityIds():rule.getFacilityIds())for(var reserved:sessions.findByAcademyIdAndFacilityIdAndStatusIn(b.getAcademyId(),facility,List.of("RESERVED","STARTED"))){
   if(b.getId().equals(reserved.getTrainingBatchId()))continue;var start="RESERVED".equals(reserved.getStatus())?reserved.getReservedStart():reserved.getStartedAt();var end="RESERVED".equals(reserved.getStatus())?reserved.getReservedEnd():reserved.getPlannedEndAt();if(start==null)throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
   var first=from.isAfter(rule.getEffectiveFrom())?from:rule.getEffectiveFrom();if(b.getStartDate().isAfter(first))first=b.getStartDate();if(start.toLocalDate().isAfter(first))first=start.toLocalDate();first=first.plusDays(Math.floorMod(rule.getDayOfWeek()-first.getDayOfWeek().getValue(),7));
   if(!first.atTime(rule.getEndTime()).isAfter(start))first=first.plusDays(7);
   if((b.getEndDate()==null||!first.isAfter(b.getEndDate()))&&(rule.getEffectiveTo()==null||!first.isAfter(rule.getEffectiveTo()))&&(end==null||first.atTime(rule.getStartTime()).isBefore(end))&&first.atTime(rule.getEndTime()).isAfter(start))throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
  }
 }
 /** Called only by authenticated shared calendar reads and the existing academy scheduler. */
 public void materializeDay(Long academy,LocalDate day){
  if(customers.findBillingCustomerForUpdate(academy).isEmpty())return;var now=LocalDateTime.now(zone(academy));if(day.isBefore(now.toLocalDate()))return;
  for(var b:em.createQuery("from TrainingBatch where academyId=:a and status='ACTIVE'",TrainingBatch.class).setParameter("a",academy).getResultList()){
   if(day.isBefore(b.getStartDate())||b.getEndDate()!=null&&day.isAfter(b.getEndDate()))continue;
   if(em.createQuery("select count(h) from TrainingHoliday h where h.academyId=:a and h.startsOn<=:d and h.endsOn>=:d and (h.batchId is null or h.batchId=:b) and (h.sportId is null or h.sportId=:sport)",Long.class).setParameter("a",academy).setParameter("d",day).setParameter("b",b.getId()).setParameter("sport",b.getSportId()).getSingleResult()>0)continue;
   for(var rule:schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(b.getId())){
    if(rule.getDayOfWeek()!=day.getDayOfWeek().getValue()||day.isBefore(rule.getEffectiveFrom())||rule.getEffectiveTo()!=null&&day.isAfter(rule.getEffectiveTo()))continue;var start=day.atTime(rule.getStartTime());var end=day.atTime(rule.getEndTime());if(!end.isAfter(now))continue;
    var occurrence=em.createQuery("from TrainingSession where academyId=:a and batchId=:b and sessionDate=:d and startTime=:t",TrainingSession.class).setParameter("a",academy).setParameter("b",b.getId()).setParameter("d",day).setParameter("t",rule.getStartTime()).getResultStream().findFirst().orElse(null);if(occurrence!=null&&("CANCELLED".equals(occurrence.getStatus())||occurrence.isAssignmentException()))continue;
    for(var id:rule.getFacilityIds().isEmpty()?b.getFacilityIds():rule.getFacilityIds()){
     if(em.createQuery("select count(s) from AcademyRunningSession s where academyId=:a and trainingBatchId=:b and facilityId=:f and reservedStart=:t and status='RESERVED'",Long.class).setParameter("a",academy).setParameter("b",b.getId()).setParameter("f",id).setParameter("t",start).getSingleResult()>0)continue;
     var f=facilities.findById(id).filter(v->v.getAcademyId().equals(academy)&&v.isActive()).orElseThrow(()->new ArenaOpsException(ErrorCode.FACILITY_INACTIVE));em.lock(f,LockModeType.PESSIMISTIC_WRITE);if(!availability.trainingWindowAvailable(academy,id,start,end,null,b.getId()))throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
     var r=new AcademyRunningSession();r.setAcademyId(academy);r.setSportId(b.getSportId());r.setFacilityId(id);r.setStatus("RESERVED");r.setStartedAt(now);r.setReservedStart(start);r.setReservedEnd(end);r.setPlayerName(RunningSessionContracts.playerLabel("Training · "+b.getName()));r.setStartedBy("system:training");r.setRatePerHour(BigDecimal.ZERO);r.setTrainingBatchId(b.getId());r.setSessionType("TRAINING");sessions.saveAndFlush(r);
    }
   }
  }
 }

 public void snapshotLegacy(TrainingBatch b){
  for(var session:em.createQuery("from TrainingSession where academyId=:a and batchId=:b and assignmentSnapshot=false",TrainingSession.class).setParameter("a",b.getAcademyId()).setParameter("b",b.getId()).getResultList()){
   session.setCoachIds(new HashSet<>(b.getCoachIds()));session.setFacilityIds(new HashSet<>(b.getFacilityIds()));session.setAssignmentSnapshot(true);
  }
 }

}
