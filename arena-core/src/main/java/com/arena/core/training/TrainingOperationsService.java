package com.arena.core.training;

import static com.arena.core.training.TrainingOperationsContracts.*;

import com.arena.core.exception.ArenaOpsException;
import com.arena.core.exception.ErrorCode;
import com.arena.core.students.AcademyEnrollment;
import com.arena.core.students.AcademyEnrollmentRepository;
import com.arena.core.students.AcademyStudent;
import com.arena.core.students.AcademyStudentRepository;
import com.arena.core.students.AcademyStudentSportRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class TrainingOperationsService {
  @org.springframework.beans.factory.annotation.Autowired(required=false) private TrainingMembershipBilling membershipBilling;
  @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager em;
  private final AcademyAuthorization authorization;
  private final AcademyStudentRepository students;
  private final AcademyStudentSportRepository studentSports;
  private final AcademyEnrollmentRepository enrollments;
  private final TrainingBatchRepository batches;
  private final BatchScheduleRepository schedules;
  private final TrainingSessionRepository sessions;

  public TrainingOperationsService(AcademyAuthorization authorization, AcademyStudentRepository students,
      AcademyStudentSportRepository studentSports, AcademyEnrollmentRepository enrollments,
      TrainingBatchRepository batches, BatchScheduleRepository schedules, TrainingSessionRepository sessions) {
    this.authorization = authorization;
    this.students = students;
    this.studentSports = studentSports;
    this.enrollments = enrollments;
    this.batches = batches;
    this.schedules = schedules;
    this.sessions = sessions;
  }

  private AcademyAuthorization.Actor assignmentActor(Jwt jwt){var a=authorization.actor(jwt);if(!a.permitted("ASSIGN_BATCHES")&&!a.permitted("TRANSFER_BATCHES"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return a;}
  public EnrollmentView enroll(Jwt jwt, Enroll request) {
    var actor = assignmentActor(jwt);
    if(!actor.manager()&&!assignedCoach(actor,request.batchId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    Long academyId = actor.academyId();
    AcademyStudent student = student(request.studentId(), academyId);
    if (!"ACTIVE".equals(student.getStatus())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    TrainingBatch batch = batches.findByIdAndAcademyIdForUpdate(request.batchId(), academyId)
      .orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
    if (!"ACTIVE".equals(batch.getStatus()) || request.endDate() != null && request.endDate().isBefore(request.startDate())) {
      throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    }
    boolean matchingSport = studentSports.findByStudentIdAndAcademyIdOrderBySportId(student.getId(), academyId)
        .stream().anyMatch(link -> "ACTIVE".equals(link.getStatus()) && Objects.equals(link.getSportId(), batch.getSportId()));
    if (!matchingSport) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    if (enrollments.existsByAcademyIdAndStudentIdAndBatchIdAndStatus(academyId, student.getId(), batch.getId(), "ACTIVE")) {
      throw new ArenaOpsException(ErrorCode.TRAINING_ALREADY_ASSIGNED);
    }
    if (batch.getCapacity() != null && EnrollmentRules.maximum(enrollments.findByAcademyIdAndBatchIdOrderByCreatedAtDesc(academyId,batch.getId()),request.startDate(),request.endDate()) >= batch.getCapacity()) {
      throw new ArenaOpsException(ErrorCode.TRAINING_BATCH_FULL);
    }
    if(batch.getStartDate()!=null&&request.startDate().isBefore(batch.getStartDate()) || batch.getEndDate()!=null&&(request.startDate().isAfter(batch.getEndDate())||request.endDate()!=null&&request.endDate().isAfter(batch.getEndDate())))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    for(var old:enrollments.findByAcademyIdAndStudentIdOrderByCreatedAtDesc(academyId,student.getId())){
      if(!"ACTIVE".equals(old.getStatus())||old.getEndDate()!=null&&old.getEndDate().isBefore(request.startDate())||request.endDate()!=null&&request.endDate().isBefore(old.getStartDate()))continue;
      for(var left:schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(old.getBatchId()))for(var right:schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(batch.getId()))if(EnrollmentRules.conflict(left,right,old.getStartDate().isAfter(request.startDate())?old.getStartDate():request.startDate(),old.getEndDate()==null?request.endDate():request.endDate()==null||old.getEndDate().isBefore(request.endDate())?old.getEndDate():request.endDate()))throw new ArenaOpsException(ErrorCode.TRAINING_SCHEDULE_CONFLICT);
    }
    if(request.membershipId()!=null){var m=em.find(com.arena.core.play.PlayMembership.class,request.membershipId());if(m==null||!academyId.equals(m.getAcademyId())||!"TRAINING".equals(m.getType())||!student.getId().equals(m.getStudentId())||!batch.getSportId().equals(m.getSportId())||!"ACTIVE".equals(m.getStatus())||request.startDate().isBefore(m.getStartsOn())||request.startDate().isAfter(m.getEndsOn()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);if(!TrainingMembershipRules.eligible(m,batch))throw new ArenaOpsException(ErrorCode.MEMBERSHIP_BATCH_NOT_ELIGIBLE);var entries=schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(batch.getId()).stream().filter(e->(e.getEffectiveTo()==null||!e.getEffectiveTo().isBefore(request.startDate()))&&(request.endDate()==null||!e.getEffectiveFrom().isAfter(request.endDate()))).toList();if(m.getTrainingSessionMinutes()!=null&&entries.stream().anyMatch(e->java.time.Duration.between(e.getStartTime(),e.getEndTime()).toMinutes()!=m.getTrainingSessionMinutes()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);if(m.getTrainingSessionsPerWeek()!=null&&entries.stream().map(BatchSchedule::getDayOfWeek).distinct().count()>m.getTrainingSessionsPerWeek())throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}
    boolean additional=enrollments.findByAcademyIdAndStudentIdOrderByCreatedAtDesc(academyId,student.getId()).stream().filter(e->!"CANCELLED".equals(e.getStatus())&&(e.getEndDate()==null||!e.getEndDate().isBefore(request.startDate()))&&(request.endDate()==null||!request.endDate().isBefore(e.getStartDate()))).anyMatch(e->batch(e.getBatchId(),academyId).getSportId().equals(batch.getSportId()));
    var policy=em==null?null:em.find(AttendanceSettings.class,academyId);if(additional&&(policy==null||!policy.isAdditionalBatches()))throw new ArenaOpsException(ErrorCode.TRAINING_ADDITIONAL_BATCH_DISABLED);
    AcademyEnrollment enrollment = new AcademyEnrollment();enrollment.setAssignmentType(additional?"ADDITIONAL":"PRIMARY");enrollment.setMembershipId(request.membershipId());
    enrollment.setAcademyId(academyId);
    enrollment.setStudentId(student.getId());
    enrollment.setBatchId(batch.getId());
    enrollment.setStartDate(request.startDate());
    enrollment.setEndDate(request.endDate());
    enrollment.setStatus("ACTIVE");
    enrollment.setCreatedBy(actor.user().getUsername());
    enrollment.setUpdatedBy(actor.user().getUsername());
    enrollments.saveAndFlush(enrollment);if(em!=null){var h=new AttendanceChange();h.setAcademyId(academyId);h.setBatchId(batch.getId());h.setStudentId(student.getId());h.setActor(actor.user().getUsername());h.setAction("STUDENT_ASSIGNED");h.setNewStatus(enrollment.getAssignmentType());h.setReason("from="+request.startDate()+";to="+request.endDate());em.persist(h);}return enrollmentView(enrollment, student, batch);
  }

  @Transactional
  public List<EnrollmentView> batchEnrollments(Jwt jwt, Long batchId) {
    var actor=authorization.actor(jwt);Long academyId=actor.academyId();
    TrainingBatch batch = batch(batchId, academyId);if(!actor.manager()&&!assignedCoach(actor,batchId))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    return enrollments.findByAcademyIdAndBatchIdOrderByCreatedAtDesc(academyId, batchId).stream()
        .map(enrollment -> enrollmentView(enrollment, student(enrollment.getStudentId(), academyId), batch)).toList();
  }

  @Transactional
  public List<EnrollmentView> studentEnrollments(Jwt jwt, Long studentId) {
    Long academyId = authorization.manage(jwt).academyId();
    student(studentId, academyId);
    return enrollments.findByAcademyIdAndStudentIdOrderByCreatedAtDesc(academyId, studentId).stream()
        .map(enrollment -> enrollmentView(enrollment, student(enrollment.getStudentId(), academyId), batch(enrollment.getBatchId(), academyId))).toList();
  }

  public EnrollmentView endEnrollment(Jwt jwt, Long enrollmentId, EndEnrollment request) {
    var actor = authorization.require(jwt,"TRANSFER_BATCHES");
    Long academyId = actor.academyId();
    AcademyEnrollment enrollment = enrollments.findByIdAndAcademyId(enrollmentId, academyId)
        .orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
    if(!actor.manager()&&!assignedCoach(actor,enrollment.getBatchId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    if (!"ACTIVE".equals(enrollment.getStatus())) throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    LocalDate endDate = request == null || request.endDate() == null ? LocalDate.now() : request.endDate();
    boolean cancelled=endDate.isBefore(enrollment.getStartDate());
    if(cancelled)endDate=enrollment.getStartDate();
    enrollment.setEndDate(endDate);
    enrollment.setStatus(cancelled?"CANCELLED":endDate.isAfter(LocalDate.now())?"ACTIVE":"ENDED");
    enrollment.setUpdatedBy(actor.user().getUsername());
    return enrollmentView(enrollments.save(enrollment), student(enrollment.getStudentId(), academyId), batch(enrollment.getBatchId(), academyId));
  }

  public SessionView resolveSession(Jwt jwt, ResolveSession request) {
    var actor = authorization.actor(jwt);
    Long academyId = actor.academyId();
    TrainingBatch batch = batch(request.batchId(), academyId);
    if (!actor.manager() && (actor.membership() == null || !actor.roles().contains("INSTRUCTOR")
        || !batch.getCoachIds().contains(actor.membership().getId()))) {
      throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    }
    LocalDate date = request.date();
    if (!"ACTIVE".equals(batch.getStatus()) || date.isBefore(batch.getStartDate()) || batch.getEndDate() != null && date.isAfter(batch.getEndDate())) {
      throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    }
    BatchSchedule schedule = schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(batch.getId()).stream()
        .filter(value -> value.getDayOfWeek() == date.getDayOfWeek().getValue())
        .filter(value -> value.getEffectiveFrom() == null || !date.isBefore(value.getEffectiveFrom()))
        .filter(value -> value.getEffectiveTo() == null || !date.isAfter(value.getEffectiveTo()))
        .findFirst().orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
    TrainingSession occurrence = sessions.findByAcademyIdAndBatchIdAndSessionDateAndStartTime(academyId, batch.getId(), date, schedule.getStartTime())
        .orElseGet(() -> {
          TrainingSession created = new TrainingSession();
          created.setCapacitySnapshot(batch.getCapacity());
          created.setAcademyId(academyId);
          created.setBatchId(batch.getId());
          created.setSessionDate(date);
          created.setStartTime(schedule.getStartTime());
          created.setEndTime(schedule.getEndTime());
          created.setCoachIds(new java.util.HashSet<>(schedule.getCoachIds().isEmpty()?batch.getCoachIds():schedule.getCoachIds()));created.setFacilityIds(new java.util.HashSet<>(schedule.getFacilityIds().isEmpty()?batch.getFacilityIds():schedule.getFacilityIds()));created.setAssignmentSnapshot(true);
          created.setCreatedBy(actor.user().getUsername());
          created.setUpdatedBy(actor.user().getUsername());
          return sessions.saveAndFlush(created);
        });
    if(occurrence.isAssignmentSnapshot()&&!actor.manager()&&(actor.membership()==null||!occurrence.getCoachIds().contains(actor.membership().getId())))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    return sessionView(occurrence, batch);
  }

  @Transactional
  public List<SessionView> sessions(Jwt jwt, LocalDate date) {
    var actor = authorization.actor(jwt);
    Long academyId = actor.academyId();
    List<TrainingSession> all = sessions.findByAcademyIdAndSessionDateOrderByStartTime(academyId, date == null ? LocalDate.now() : date);
    return all.stream().filter(session -> actor.manager() || (session.isAssignmentSnapshot()?actor.coach()&&actor.membership()!=null&&session.getCoachIds().contains(actor.membership().getId()):assignedCoach(actor, session.getBatchId())))
        .map(session -> sessionView(session, batch(session.getBatchId(), academyId))).toList();
  }

  private boolean assignedCoach(AcademyAuthorization.Actor actor, Long batchId) {
    if (actor.membership() == null || !actor.roles().contains("INSTRUCTOR")) return false;
    TrainingBatch batch = batch(batchId, actor.academyId());
    return batch.getCoachIds().contains(actor.membership().getId());
  }

  private EnrollmentView enrollmentView(AcademyEnrollment enrollment, AcademyStudent student, TrainingBatch batch) {
    return new EnrollmentView(enrollment.getId(), student.getId(), student.getStudentCode(),
        student.getFirstName() + " " + student.getLastName(), batch.getId(), batch.getName(),
        enrollment.getStartDate(), enrollment.getEndDate(), "CANCELLED".equals(enrollment.getStatus())?"CANCELLED":enrollment.getEndDate()!=null&&enrollment.getEndDate().isBefore(LocalDate.now())?"ENDED":enrollment.getStatus(),enrollment.getAssignmentType(),enrollment.getReplacementOf(),enrollment.getOccurrenceId());
  }

  private SessionView sessionView(TrainingSession session, TrainingBatch batch) {
    return new SessionView(session.getId(), batch.getId(), batch.getName(), batch.getSportId(),
        session.getSessionDate(), session.getStartTime(), session.getEndTime(), session.getStatus());
  }

  private AcademyStudent student(Long id, Long academyId) {
    return students.findByIdAndAcademyId(id, academyId).orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
  }

  private TrainingBatch batch(Long id, Long academyId) {
    return batches.findById(id).filter(value -> academyId.equals(value.getAcademyId()))
        .orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
  }  @org.springframework.beans.factory.annotation.Autowired(required=false) private AttendanceService smartAttendance;
  @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.sessions.RunningSessionService sharedAvailability;
  @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.play.PlayOperations trainingPlay;
  public java.util.Map<String,Object> workspace(Jwt jwt,LocalDate day,LocalDate to){
    var a=authorization.manage(jwt);if(day==null)day=LocalDate.now(trainingPlay.zone(a.academyId()));if(to==null)to=day;
    if(to.isBefore(day)||java.time.temporal.ChronoUnit.DAYS.between(day,to)>31)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    var days=new java.util.ArrayList<java.util.Map<String,Object>>();for(var d=day;!d.isAfter(to);d=d.plusDays(1))days.add(smartAttendance.coachingSummary(jwt,d));
    var counts=new java.util.ArrayList<java.util.Map<String,Object>>();
    for(var b:batches.findByAcademyIdOrderByName(a.academyId())){
      var current=enrollments.findByAcademyIdAndBatchIdOrderByCreatedAtDesc(a.academyId(),b.getId()).stream().filter(e->!"CANCELLED".equals(e.getStatus())).toList();final var at=day;
      var active=current.stream().filter(e->!at.isBefore(e.getStartDate())&&(e.getEndDate()==null||!at.isAfter(e.getEndDate()))).count();
      var future=current.stream().filter(e->e.getStartDate().isAfter(at)).count();
      var row=new java.util.LinkedHashMap<String,Object>();row.put("id",b.getId());row.put("enrolled",active);row.put("future",future);row.put("remaining",b.getCapacity()==null?null:Math.max(0,b.getCapacity()-EnrollmentRules.maximum(current,at,b.getEndDate())));row.put("waiting",waitRows(a.academyId(),b.getId()).stream().filter(w->"WAITING".equals(w.getStatus())).count());counts.add(row);
    }
    return java.util.Map.of("date",day,"timezone",trainingPlay.zone(a.academyId()).getId(),"days",days,"capacity",counts,"activeStudents",em.createQuery("select count(s) from AcademyStudent s where academyId=:a and status='ACTIVE'",Long.class).setParameter("a",a.academyId()).getSingleResult(),"uniqueAssignedStudents",em.createQuery("select count(distinct e.studentId) from AcademyEnrollment e where academyId=:a and status<>'CANCELLED' and startDate<=:d and (endDate is null or endDate>=:d)",Long.class).setParameter("a",a.academyId()).setParameter("d",day).getSingleResult());
  }
  public java.util.List<EnrollmentView> bulkAssign(Jwt jwt,Long batchId,TrainingWorkspaceContracts.Bulk r){
    authorization.require(jwt,"ASSIGN_BATCHES");if(new java.util.HashSet<>(r.studentIds()).size()!=r.studentIds().size())throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    var results=new java.util.ArrayList<EnrollmentView>();for(var student:r.studentIds())results.add(enroll(jwt,new Enroll(student,batchId,r.from(),r.to())));return results;
  }
  private java.util.List<TrainingWaitlist> waitRows(Long academy,Long batchId){return em.createQuery("from TrainingWaitlist where academyId=:a and batchId=:b order by createdAt,id",TrainingWaitlist.class).setParameter("a",academy).setParameter("b",batchId).getResultList();}
  public Object waitlist(Jwt jwt,Long batchId){var a=authorization.manage(jwt);batch(batchId,a.academyId());return waitRows(a.academyId(),batchId).stream().map(w->{var st=student(w.getStudentId(),a.academyId());return java.util.Map.of("entry",w,"studentName",st.getFirstName()+" "+java.util.Objects.toString(st.getLastName(),""),"studentCode",st.getStudentCode());}).toList();}
  public TrainingWaitlist waitlist(Jwt jwt,Long batchId,TrainingWorkspaceContracts.Wait r){var a=authorization.require(jwt,"ASSIGN_BATCHES");var b=batch(batchId,a.academyId());if(!a.manager()&&!assignedCoach(a,batchId))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);var st=student(r.studentId(),a.academyId());if(!"ACTIVE".equals(st.getStatus())||studentSports.findByStudentIdAndAcademyIdOrderBySportId(st.getId(),a.academyId()).stream().noneMatch(v->b.getSportId().equals(v.getSportId())&&"ACTIVE".equals(v.getStatus())))throw new ArenaOpsException(ErrorCode.INVALID_STATE);var existing=waitRows(a.academyId(),batchId).stream().filter(w->w.getStudentId().equals(st.getId())&&"WAITING".equals(w.getStatus())).findFirst();if(existing.isPresent())return existing.get();var w=new TrainingWaitlist();w.setAcademyId(a.academyId());w.setBatchId(batchId);w.setStudentId(st.getId());w.setNotes(r.notes());w.setCreatedBy(a.user().getUsername());w.setUpdatedBy(a.user().getUsername());em.persist(w);em.flush();trainingAudit(a,null,"WAITLIST_JOINED",null,"WAITING","batch="+batchId+";student="+st.getId());return w;}
  public Object waitAction(Jwt jwt,Long id,String action,TrainingWorkspaceContracts.Admit r){var a=authorization.require(jwt,"ASSIGN_BATCHES");var w=em.find(TrainingWaitlist.class,id);if(w==null||!a.academyId().equals(w.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);if(!a.manager()&&!assignedCoach(a,w.getBatchId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);if(!"WAITING".equals(w.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);if("admit".equals(action)){if(r==null)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var waitingBatch=batch(w.getBatchId(),a.academyId());var policy=smartAttendance.settings(jwt);if(!trainingPlay.trainingEligibility(a.academyId(),w.getStudentId(),waitingBatch.getSportId(),r.from(),r.membershipId(),policy.getGraceDays()).valid())throw new ArenaOpsException(ErrorCode.INVALID_STATE);enroll(jwt,new Enroll(w.getStudentId(),w.getBatchId(),r.from(),null,r.membershipId()));w.setStatus("ADMITTED");}else if("withdraw".equals(action))w.setStatus("WITHDRAWN");else throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);w.setUpdatedBy(a.user().getUsername());trainingAudit(a,null,"WAITLIST_"+action.toUpperCase(),"WAITING",w.getStatus(),"batch="+w.getBatchId()+";student="+w.getStudentId());return w;}
  public Object alternatives(Jwt jwt,Long batchId,Long studentId){
   var a=authorization.manage(jwt);var original=batch(batchId,a.academyId());var student=student(studentId,a.academyId());
   if(!"ACTIVE".equals(student.getStatus())||studentSports.findByStudentIdAndAcademyIdOrderBySportId(studentId,a.academyId()).stream().noneMatch(s->"ACTIVE".equals(s.getStatus())&&original.getSportId().equals(s.getSportId())))return java.util.List.of();
   var today=LocalDate.now(trainingPlay.zone(a.academyId()));var settings=smartAttendance.settings(jwt);var preferences=schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(batchId);var results=new java.util.ArrayList<java.util.Map<String,Object>>();
   for(var candidate:batches.findByAcademyIdOrderByName(a.academyId())){
    if(candidate.getId().equals(batchId)||!"ACTIVE".equals(candidate.getStatus())||!candidate.getSportId().equals(original.getSportId())||original.getLevel()!=null&&candidate.getLevel()!=null&&!original.getLevel().equalsIgnoreCase(candidate.getLevel()))continue;
    var from=candidate.getStartDate().isAfter(today)?candidate.getStartDate():today;if(candidate.getEndDate()!=null&&candidate.getEndDate().isBefore(from))continue;
    var occupied=EnrollmentRules.maximum(enrollments.findByAcademyIdAndBatchIdOrderByCreatedAtDesc(a.academyId(),candidate.getId()),from,candidate.getEndDate());if(candidate.getCapacity()!=null&&occupied>=candidate.getCapacity())continue;
    var rules=schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(candidate.getId()).stream().filter(r->r.getEffectiveTo()==null||!r.getEffectiveTo().isBefore(from)).toList();if(rules.isEmpty())continue;
    var eligible=trainingPlay.trainingEligibility(a.academyId(),studentId,candidate.getSportId(),from,null,settings.getGraceDays());if(!eligible.valid()||eligible.outstandingFees()&&java.util.Set.of("BLOCK","REQUIRE_APPROVAL").contains(settings.getFeesPolicy()))continue;
    var plans=em.createQuery("from PlayMembership where academyId=:a and studentId=:s and sportId=:p and type='TRAINING' and status='ACTIVE'",com.arena.core.play.PlayMembership.class).setParameter("a",a.academyId()).setParameter("s",studentId).setParameter("p",candidate.getSportId()).getResultList();
    if(plans.stream().noneMatch(m->!from.isBefore(m.getStartsOn())&&!from.isAfter(m.getEndsOn().plusDays(settings.getGraceDays()))&&(m.getTrainingSessionMinutes()==null||rules.stream().allMatch(r->java.time.Duration.between(r.getStartTime(),r.getEndTime()).toMinutes()==m.getTrainingSessionMinutes()))&&(m.getTrainingSessionsPerWeek()==null||rules.stream().map(BatchSchedule::getDayOfWeek).distinct().count()<=m.getTrainingSessionsPerWeek())))continue;
    boolean conflict=false;for(var existing:enrollments.findByAcademyIdAndStudentIdOrderByCreatedAtDesc(a.academyId(),studentId)){
     if("CANCELLED".equals(existing.getStatus())||existing.getBatchId().equals(batchId)||existing.getEndDate()!=null&&existing.getEndDate().isBefore(from))continue;
     var effective=existing.getStartDate().isAfter(from)?existing.getStartDate():from;var until=existing.getEndDate()==null?candidate.getEndDate():candidate.getEndDate()==null||existing.getEndDate().isBefore(candidate.getEndDate())?existing.getEndDate():candidate.getEndDate();
     for(var left:schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(existing.getBatchId()))for(var right:rules)if(EnrollmentRules.conflict(left,right,effective,until))conflict=true;
    }if(conflict)continue;
    int score=0;for(var rule:rules)for(var preference:preferences)if(rule.getDayOfWeek()==preference.getDayOfWeek()){score+=10;if(rule.getStartTime().equals(preference.getStartTime()))score+=5;}
    var candidateCoaches=new java.util.HashSet<>(candidate.getCoachIds());rules.forEach(rule->candidateCoaches.addAll(rule.getCoachIds()));var row=new java.util.LinkedHashMap<String,Object>();row.put("batch",candidate);row.put("schedules",rules);row.put("remaining",candidate.getCapacity()==null?null:Math.max(0,candidate.getCapacity()-occupied));row.put("membershipEligible",true);row.put("membershipReview",eligible.withinGrace()||eligible.outstandingFees());row.put("score",score);row.put("coaches",em.createQuery("select c.name from AcademyStaff c where c.academyId=:a and c.id in :ids",String.class).setParameter("a",a.academyId()).setParameter("ids",candidateCoaches.isEmpty()?java.util.Set.of(-1L):candidateCoaches).getResultList());results.add(row);
   }
   results.sort(java.util.Comparator.<java.util.Map<String,Object>>comparingInt(r->(Integer)r.get("score")).reversed().thenComparing(r->((TrainingBatch)r.get("batch")).getName(),String.CASE_INSENSITIVE_ORDER));return results;
  }
  public Object changeOccurrence(Jwt jwt,Long id,TrainingWorkspaceContracts.Change r){
    var a=authorization.require(jwt,"MANAGE_SCHEDULES");var s=occurrence(a,id);var b=batch(s.getBatchId(),a.academyId());if(!a.manager()&&!assignedCoach(a,b.getId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    var now=java.time.LocalDateTime.now(trainingPlay.zone(a.academyId()));if(!"SCHEDULED".equals(s.getStatus())||!s.getSessionDate().atTime(s.getStartTime()).isAfter(now))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
    smartAttendance.generate(a.academyId(),s.getSessionDate());
    for(var coach:r.coachIds()){var c=em.find(AcademyStaff.class,coach);var profile=em.find(CoachProfile.class,coach);if(c==null||!a.academyId().equals(c.getAcademyId())||!c.isActive()||!(profile!=null&&profile.isActive()||"COACH".equals(c.getRole())||c.getApplicationRoles().contains("INSTRUCTOR"))||!c.getSportIds().contains(b.getSportId()))throw new ArenaOpsException(ErrorCode.TRAINING_COACH_INVALID);
      for(var other:sessions.findByAcademyIdAndSessionDateOrderByStartTime(a.academyId(),s.getSessionDate()))if(!other.getId().equals(id)&&!"CANCELLED".equals(other.getStatus())&&s.getStartTime().isBefore(other.getEndTime())&&other.getStartTime().isBefore(s.getEndTime())&&(other.isAssignmentSnapshot()?other.getCoachIds():batch(other.getBatchId(),a.academyId()).getCoachIds()).contains(coach))throw new ArenaOpsException(ErrorCode.TRAINING_SCHEDULE_CONFLICT);
    }
    if(s.isAssignmentException()&&s.getCoachIds().equals(r.coachIds())&&s.getFacilityIds().equals(r.facilityIds())&&Objects.equals(s.getChangeReason(),r.reason()))return s;
    var before="coaches="+s.getCoachIds()+";facilities="+s.getFacilityIds();
    var ledger=em.createQuery("from AcademyRunningSession where academyId=:a and trainingBatchId=:b and reservedStart=:t and status='RESERVED'",com.arena.core.sessions.AcademyRunningSession.class).setParameter("a",a.academyId()).setParameter("b",b.getId()).setParameter("t",s.getSessionDate().atTime(s.getStartTime())).getResultList();
    for(var facility:new java.util.TreeSet<>(r.facilityIds())){
      var f=em.find(AcademyPlayArea.class,facility);if(f==null||!a.academyId().equals(f.getAcademyId())||!f.isActive()||!b.getSportId().equals(f.getSportId()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);em.lock(f,jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
      if(ledger.stream().anyMatch(l->facility.equals(l.getFacilityId())))continue;
      var start=s.getSessionDate().atTime(s.getStartTime());var end=s.getSessionDate().atTime(s.getEndTime());if(!sharedAvailability.trainingWindowAvailable(a.academyId(),facility,start,end,null,b.getId()))throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);
      var allocation=new com.arena.core.sessions.AcademyRunningSession();allocation.setAcademyId(a.academyId());allocation.setSportId(b.getSportId());allocation.setFacilityId(facility);allocation.setTrainingBatchId(b.getId());allocation.setSessionType("TRAINING");allocation.setStatus("RESERVED");allocation.setStartedAt(now);allocation.setReservedStart(start);allocation.setReservedEnd(end);allocation.setPlayerName(com.arena.core.sessions.RunningSessionContracts.playerLabel("Training · "+b.getName()));allocation.setStartedBy(a.user().getUsername());allocation.setRatePerHour(java.math.BigDecimal.ZERO);em.persist(allocation);em.flush();
    }
    for(var allocation:ledger)if(!r.facilityIds().contains(allocation.getFacilityId())){allocation.setStatus("CANCELLED");allocation.setStoppedAt(now);}
    s.setCoachIds(new java.util.HashSet<>(r.coachIds()));s.setFacilityIds(new java.util.HashSet<>(r.facilityIds()));s.setAssignmentSnapshot(true);s.setAssignmentException(true);s.setChangeReason(r.reason());s.setUpdatedBy(a.user().getUsername());trainingAudit(a,s,"SESSION_ASSIGNMENTS",before,"coaches="+s.getCoachIds()+";facilities="+s.getFacilityIds(),r.reason());notice(a,s,"ASSIGNMENTS","Training coaching team or facility allocation changed");return s;
  }
  public Object cancelOccurrence(Jwt jwt,Long id,TrainingWorkspaceContracts.Reason r){var a=authorization.require(jwt,"MANAGE_SCHEDULES");var s=occurrence(a,id);if(!a.manager()&&!assignedCoach(a,s.getBatchId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);if(!"SCHEDULED".equals(s.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);if(s.getAttendanceConfirmedAt()!=null||s.getTrainingStartedAt()!=null)throw new ArenaOpsException(ErrorCode.INVALID_STATE);if(!a.manager()&&s.getSessionDate().atTime(s.getStartTime()).isBefore(java.time.LocalDateTime.now(trainingPlay.zone(a.academyId()))))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);var before=s.getStatus();s.setStatus("CANCELLED");s.setAssignmentException(true);s.setChangeReason(r.reason());s.setUpdatedBy(a.user().getUsername());release(s);if(membershipBilling!=null)membershipBilling.cancelled(a,s);trainingAudit(a,s,"SESSION_CANCELLED",before,"CANCELLED",r.reason());notice(a,s,"CANCELLED","Training session cancelled: "+r.reason());return s;}
  public Object retrospective(Jwt jwt,Long id,TrainingWorkspaceContracts.Retrospective r){var a=authorization.manage(jwt);var s=occurrence(a,id);var now=java.time.LocalDateTime.now(trainingPlay.zone(a.academyId()));if(s.getSessionDate().atTime(s.getEndTime()).isAfter(now)||!java.util.Set.of("SCHEDULED","RUNNING").contains(s.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);if(!"CANCELLED".equals(r.status())){if(r.actualStart()==null||r.actualEnd()==null||!r.actualEnd().isAfter(r.actualStart())||r.actualEnd().isAfter(now)||!r.actualStart().toLocalDate().equals(s.getSessionDate())||!r.actualEnd().toLocalDate().equals(s.getSessionDate())||s.getTrainingStartedAt()!=null&&!s.getTrainingStartedAt().equals(r.actualStart()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);s.setTrainingStartedAt(r.actualStart());s.setTrainingEndedAt(r.actualEnd());}else {if(r.actualStart()!=null||r.actualEnd()!=null||s.getTrainingStartedAt()!=null||s.getAttendanceConfirmedAt()!=null)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);release(s);}var before=s.getStatus();s.setStatus("PARTIAL".equals(r.status())?"COMPLETED":r.status());s.setExecutionOutcome("PARTIAL".equals(r.status())?"PARTIAL":"COMPLETED".equals(r.status())?"CONDUCTED":"NOT_CONDUCTED");s.setExecutionConfirmedAt(now);s.setExecutionConfirmedBy(a.user().getUsername());s.setChangeReason(r.reason());s.setAssignmentException(true);if(membershipBilling!=null&&"CANCELLED".equals(s.getStatus()))membershipBilling.cancelled(a,s);trainingAudit(a,s,"EXECUTION_RESOLVED",before,r.status(),r.reason());return s;}
  private TrainingSession occurrence(AcademyAuthorization.Actor a,Long id){var s=sessions.findByIdAndAcademyId(id,a.academyId()).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));em.lock(s,jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);return s;}
  private void release(TrainingSession s){for(var r:em.createQuery("from AcademyRunningSession where academyId=:a and trainingBatchId=:b and reservedStart=:t and status='RESERVED'",com.arena.core.sessions.AcademyRunningSession.class).setParameter("a",s.getAcademyId()).setParameter("b",s.getBatchId()).setParameter("t",s.getSessionDate().atTime(s.getStartTime())).getResultList()){r.setStatus("CANCELLED");r.setStoppedAt(java.time.LocalDateTime.now(trainingPlay.zone(s.getAcademyId())));}}
  private void trainingAudit(AcademyAuthorization.Actor a,TrainingSession s,String action,String previous,String next,String reason){var h=new AttendanceChange();h.setAcademyId(a.academyId());h.setActor(a.user().getUsername());h.setSessionId(s==null?null:s.getId());h.setBatchId(s==null?null:s.getBatchId());h.setAction(action);h.setPreviousStatus(previous);h.setNewStatus(next);h.setReason(reason);em.persist(h);}
  private void notice(AcademyAuthorization.Actor a,TrainingSession s,String kind,String message){var n=new com.arena.core.play.OperationalNotice();n.setAcademyId(a.academyId());n.setNoticeKey("TRAINING:"+kind+":"+s.getId()+":"+java.util.UUID.randomUUID());n.setEntityType("TRAINING_SESSION");n.setEntityId(s.getId());n.setKind(kind);n.setMessage(message.length()>255?message.substring(0,255):message);n.setSeverity("NOTICE");n.setPath("/academy/batches?date="+s.getSessionDate()+"&sessionId="+s.getId());n.setCreatedAt(java.time.LocalDateTime.now(trainingPlay.zone(a.academyId())));em.persist(n);}
  public Object history(Jwt jwt,Long batchId){var a=authorization.manage(jwt);batch(batchId,a.academyId());return em.createQuery("from AttendanceChange where academyId=:a and (batchId=:b or sessionId in (select id from TrainingSession where academyId=:a and batchId=:b)) order by id desc",AttendanceChange.class).setParameter("a",a.academyId()).setParameter("b",batchId).setMaxResults(200).getResultList();}

  public Object temporaryTransfer(Jwt jwt,Long enrollmentId,TrainingWorkspaceContracts.Temporary r){
   var a=authorization.require(jwt,"TRANSFER_BATCHES");var old=enrollments.findByIdAndAcademyId(enrollmentId,a.academyId()).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
   if(!a.manager()&&!assignedCoach(a,old.getBatchId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
   var source=batch(old.getBatchId(),a.academyId());var target=batch(r.batchId(),a.academyId());var today=LocalDate.now(trainingPlay.zone(a.academyId()));
   if(!"ACTIVE".equals(old.getStatus())||old.getReplacementOf()!=null||source.getId().equals(target.getId())||!source.getSportId().equals(target.getSportId())||r.from().isBefore(today)||r.from().isBefore(old.getStartDate())||r.to().isBefore(r.from())||old.getEndDate()!=null&&r.to().isAfter(old.getEndDate()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
   Long sourceOccurrence=null;
   smartAttendance.generate(a.academyId(),r.from());
   if(r.occurrenceId()!=null){var originals=sessions.findByAcademyIdAndSessionDateOrderByStartTime(a.academyId(),r.from()).stream().filter(s->source.getId().equals(s.getBatchId())&&!"CANCELLED".equals(s.getStatus())).toList();
    if(r.sourceOccurrenceId()!=null){var specified=occurrence(a,r.sourceOccurrenceId());if(!source.getId().equals(specified.getBatchId())||!specified.getSessionDate().equals(r.from()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);sourceOccurrence=specified.getId();}else{if(originals.size()!=1)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);sourceOccurrence=originals.get(0).getId();}
    var occurrence=occurrence(a,r.occurrenceId());if(!target.getId().equals(occurrence.getBatchId())||!r.from().equals(r.to())||!r.from().equals(occurrence.getSessionDate())||!"SCHEDULED".equals(occurrence.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}
   if(em.createQuery("select count(e) from AcademyEnrollment e where e.academyId=:a and e.replacementOf=:old and e.status<>'CANCELLED' and e.startDate<=:t and e.endDate>=:f",Long.class).setParameter("a",a.academyId()).setParameter("old",old.getId()).setParameter("f",r.from()).setParameter("t",r.to()).getSingleResult()>0)throw new ArenaOpsException(ErrorCode.TRAINING_TRANSFER_OVERLAP);
   for(var existing:em.createQuery("from TrainingSession where academyId=:a and batchId=:b and sessionDate between :f and :t",TrainingSession.class).setParameter("a",a.academyId()).setParameter("b",source.getId()).setParameter("f",r.from()).setParameter("t",r.to()).getResultList())if((sourceOccurrence==null||sourceOccurrence.equals(existing.getId()))&&(existing.getTrainingStartedAt()!=null||existing.getAttendanceConfirmedAt()!=null))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
   old.setStatus("CANCELLED");em.flush();var view=enroll(jwt,new Enroll(old.getStudentId(),r.batchId(),r.from(),r.to(),old.getMembershipId()));old.setStatus("ACTIVE");var temporary=em.find(AcademyEnrollment.class,view.id());temporary.setReplacementOf(old.getId());temporary.setOccurrenceId(r.occurrenceId());temporary.setSourceOccurrenceId(sourceOccurrence);temporary.setAssignmentType(r.occurrenceId()==null?"TEMPORARY":"SESSION");
   trainingAudit(a,null,"TEMPORARY_TRANSFER",source.getName(),target.getName(),"enrollment="+old.getId()+";from="+r.from()+";to="+r.to()+";"+r.reason());em.flush();return enrollmentView(temporary,student(old.getStudentId(),a.academyId()),target);
  }
  public Object automation(Jwt jwt,TrainingWorkspaceContracts.Automation r){var a=r==null?authorization.manage(jwt):authorization.owner(jwt);var settings=smartAttendance.settings(jwt);if(r!=null){settings.setGenerationDays(r.generationDays());settings.setLateStartMinutes(r.lateStartMinutes());settings.setCompletionReminderMinutes(r.completionReminderMinutes());settings.setCapacityOverride(r.capacityOverride());settings.setAdditionalBatches(r.additionalBatches());settings.setWaitingListNotices(r.waitingListNotices());settings.setCompensationExtensionDays(r.compensationExtensionDays());em.merge(settings);trainingAudit(a,null,"AUTOMATION_SETTINGS",null,null,"Owner configured training policies");}return settings;}
  public Object holiday(Jwt jwt,TrainingWorkspaceContracts.Holiday r,boolean apply){
   var a=authorization.require(jwt,"MANAGE_SCHEDULES");if(!a.manager())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);var today=LocalDate.now(trainingPlay.zone(a.academyId()));if(r.from().isBefore(today)||r.to().isBefore(r.from())||java.time.temporal.ChronoUnit.DAYS.between(r.from(),r.to())>366)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);if(r.batchId()!=null)batch(r.batchId(),a.academyId());if(r.sportId()!=null){var sport=em.find(AcademySport.class,r.sportId());if(sport==null||!a.academyId().equals(sport.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);}
   for(var day=r.from();!day.isAfter(r.to());day=day.plusDays(1))smartAttendance.generate(a.academyId(),day);
   var affected=em.createQuery("from TrainingSession where academyId=:a and sessionDate between :f and :t and status<>'CANCELLED' order by sessionDate,startTime",TrainingSession.class).setParameter("a",a.academyId()).setParameter("f",r.from()).setParameter("t",r.to()).getResultList().stream().filter(s->r.batchId()==null||r.batchId().equals(s.getBatchId())).filter(s->r.sportId()==null||r.sportId().equals(batch(s.getBatchId(),a.academyId()).getSportId())).toList();
   if(!apply){var students=new java.util.HashSet<Long>();var coaches=new java.util.HashSet<Long>();var facilities=new java.util.HashSet<Long>();for(var session:affected){smartAttendance.sessionStudents(jwt,session.getId()).forEach(st->students.add(st.studentId()));coaches.addAll(session.getCoachIds());facilities.addAll(session.getFacilityIds());}return java.util.Map.of("sessions",affected,"sessionCount",affected.size(),"uniqueStudents",students.size(),"coachCount",coaches.size(),"facilityCount",facilities.size(),"recreationalReservationsAffected",0,"membershipChanges",0);}
   if(affected.stream().anyMatch(s->!"SCHEDULED".equals(s.getStatus())||s.getAttendanceConfirmedAt()!=null))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
   var holiday=new TrainingHoliday();holiday.setAcademyId(a.academyId());holiday.setBatchId(r.batchId());holiday.setSportId(r.sportId());holiday.setStartsOn(r.from());holiday.setEndsOn(r.to());holiday.setReason(r.reason());holiday.setCreatedBy(a.user().getUsername());holiday.setUpdatedBy(a.user().getUsername());em.persist(holiday);
   for(var s:affected)cancelOccurrence(jwt,s.getId(),new TrainingWorkspaceContracts.Reason(r.reason()));trainingAudit(a,null,"TRAINING_HOLIDAY",null,null,r.from()+"–"+r.to()+";scope batch="+r.batchId()+" sport="+r.sportId()+";"+r.reason());em.flush();return java.util.Map.of("holiday",holiday,"cancelledSessions",affected.size());
  }
  public Object makeup(Jwt jwt,Long id,TrainingWorkspaceContracts.Makeup r){
   var a=authorization.require(jwt,"MANAGE_SCHEDULES");var original=occurrence(a,id);if(!a.manager()&&!assignedCoach(a,original.getBatchId()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);var b=batch(original.getBatchId(),a.academyId());var now=java.time.LocalDateTime.now(trainingPlay.zone(a.academyId()));if(!"CANCELLED".equals(original.getStatus())||!r.end().isAfter(r.start())||!r.date().atTime(r.start()).isAfter(now))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
   if(em.createQuery("select count(s) from TrainingSession s where s.replacesSessionId=:id",Long.class).setParameter("id",id).getSingleResult()>0||sessions.findByAcademyIdAndBatchIdAndSessionDateAndStartTime(a.academyId(),b.getId(),r.date(),r.start()).isPresent())throw new ArenaOpsException(ErrorCode.TRAINING_MAKEUP_EXISTS);
   var s=new TrainingSession();s.setCapacitySnapshot(b.getCapacity());s.setAcademyId(a.academyId());s.setBatchId(b.getId());s.setSessionDate(r.date());s.setStartTime(r.start());s.setEndTime(r.end());s.setReplacesSessionId(id);s.setCreatedBy(a.user().getUsername());s.setUpdatedBy(a.user().getUsername());sessions.saveAndFlush(s);changeOccurrence(jwt,s.getId(),r.assignments());trainingAudit(a,s,"MAKEUP_SCHEDULED",null,"SCHEDULED","original="+id+";"+r.assignments().reason());return s;
  }
  public Object compensate(Jwt jwt,Long id,TrainingWorkspaceContracts.Compensation r){
   var a=authorization.owner(jwt);var s=occurrence(a,id);var settings=smartAttendance.settings(jwt);if(!"CANCELLED".equals(s.getStatus())||settings.getCompensationExtensionDays()<r.days())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
   var m=em.find(com.arena.core.play.PlayMembership.class,r.membershipId());var b=batch(s.getBatchId(),a.academyId());if(m==null||!a.academyId().equals(m.getAcademyId())||!"TRAINING".equals(m.getType())||!b.getSportId().equals(m.getSportId())||s.getSessionDate().isBefore(m.getStartsOn())||s.getSessionDate().isAfter(m.getEndsOn())||enrollments.findByAcademyIdAndBatchIdOrderByCreatedAtDesc(a.academyId(),b.getId()).stream().noneMatch(e->m.getStudentId().equals(e.getStudentId())&&!"CANCELLED".equals(e.getStatus())&&!s.getSessionDate().isBefore(e.getStartDate())&&(e.getEndDate()==null||!s.getSessionDate().isAfter(e.getEndDate()))))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
   if(em.createQuery("select count(c) from TrainingCompensation c where academyId=:a and sessionId=:s and membershipId=:m",Long.class).setParameter("a",a.academyId()).setParameter("s",id).setParameter("m",m.getId()).getSingleResult()>0)throw new ArenaOpsException(ErrorCode.TRAINING_COMPENSATION_EXISTS);
   var before=m.getEndsOn();m.setEndsOn(before.plusDays(r.days()));var compensation=new TrainingCompensation();compensation.setAcademyId(a.academyId());compensation.setSessionId(id);compensation.setMembershipId(m.getId());compensation.setDays(r.days());compensation.setReason(r.reason());compensation.setApprovedBy(a.user().getUsername());compensation.setApprovedAt(java.time.LocalDateTime.now(trainingPlay.zone(a.academyId())));em.persist(compensation);trainingAudit(a,s,"MEMBERSHIP_COMPENSATION",before.toString(),m.getEndsOn().toString(),"membership="+m.getId()+";"+r.reason());return java.util.Map.of("membershipId",m.getId(),"previousEnd",before,"newEnd",m.getEndsOn());
  }

  public Object overrideCapacity(Jwt jwt,Long id,TrainingWorkspaceContracts.Override r){
   var a=authorization.owner(jwt);var settings=smartAttendance.settings(jwt);var b=batch(id,a.academyId());if(!settings.isCapacityOverride()||!r.confirmed()||b.getHardCapacity()==null||b.getCapacity()==null)throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
   var original=b.getCapacity();var occupied=EnrollmentRules.maximum(enrollments.findByAcademyIdAndBatchIdOrderByCreatedAtDesc(a.academyId(),id),r.from(),b.getEndDate());if(occupied>=b.getHardCapacity())throw new ArenaOpsException(ErrorCode.TRAINING_SAFETY_CAPACITY);
   var allocations=new java.util.ArrayList<java.util.Set<Long>>();allocations.add(b.getFacilityIds());for(var rule:schedules.findByBatchIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(id))if(rule.getEffectiveTo()==null||!rule.getEffectiveTo().isBefore(r.from()))allocations.add(rule.getFacilityIds().isEmpty()?b.getFacilityIds():rule.getFacilityIds());
   for(var allocation:allocations){int limit=0;boolean configured=false,unknown=false;for(var facility:allocation){var f=em.find(AcademyPlayArea.class,facility);if(f==null||!f.isActive())throw new ArenaOpsException(ErrorCode.FACILITY_INACTIVE);if(f.getCapacity()==null)unknown=true;else{configured=true;limit+=f.getCapacity();}}if(configured&&(unknown||occupied>=limit))throw new ArenaOpsException(ErrorCode.TRAINING_SAFETY_CAPACITY);}

   b.setCapacity(b.getHardCapacity());var result=enroll(jwt,new Enroll(r.studentId(),id,r.from(),null,r.membershipId()));b.setCapacity(original);var enrollment=em.find(AcademyEnrollment.class,result.id());enrollment.setAssignmentType("CAPACITY_OVERRIDE");trainingAudit(a,null,"CAPACITY_OVERRIDE",original.toString(),original.toString(),"batch="+id+";student="+r.studentId()+";"+r.reason());em.flush();return enrollmentView(enrollment,student(r.studentId(),a.academyId()),b);
  }

  public Object roster(Jwt jwt,Long id,int page,int size){var a=authorization.manage(jwt);batch(id,a.academyId());if(page<0||size<1||size>100)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var rows=em.createQuery("from AcademyEnrollment where academyId=:a and batchId=:b order by createdAt desc,id desc",AcademyEnrollment.class).setParameter("a",a.academyId()).setParameter("b",id).setFirstResult(Math.multiplyExact(page,size)).setMaxResults(size).getResultList();var count=em.createQuery("select count(e) from AcademyEnrollment e where academyId=:a and batchId=:b",Long.class).setParameter("a",a.academyId()).setParameter("b",id).getSingleResult();return new org.springframework.data.domain.PageImpl<>(rows.stream().map(e->enrollmentView(e,student(e.getStudentId(),a.academyId()),batch(id,a.academyId()))).toList(),org.springframework.data.domain.PageRequest.of(page,size),count);}

 public Object block(Jwt jwt,TrainingWorkspaceContracts.Block r){var a=authorization.operations(jwt);var now=java.time.LocalDateTime.now(trainingPlay.zone(a.academyId()));if(r.start().isBefore(now)||!r.end().isAfter(r.start())||java.time.Duration.between(r.start(),r.end()).toDays()>366)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var f=em.find(AcademyPlayArea.class,r.facilityId());if(f==null||!a.academyId().equals(f.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);em.lock(f,jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);if(!sharedAvailability.windowAvailable(a.academyId(),f.getId(),r.start(),r.end(),null))throw new ArenaOpsException(ErrorCode.FACILITY_TIME_UNAVAILABLE);var allocation=new com.arena.core.sessions.AcademyRunningSession();allocation.setAcademyId(a.academyId());allocation.setSportId(f.getSportId());allocation.setFacilityId(f.getId());allocation.setSessionType("MAINTENANCE");allocation.setStatus("RESERVED");allocation.setStartedAt(now);allocation.setReservedStart(r.start());allocation.setReservedEnd(r.end());allocation.setPlayerName(com.arena.core.sessions.RunningSessionContracts.playerLabel("Maintenance · "+r.reason()));allocation.setStartedBy(a.user().getUsername());allocation.setRatePerHour(java.math.BigDecimal.ZERO);em.persist(allocation);trainingAudit(a,null,"FACILITY_MAINTENANCE",null,null,"facility="+f.getId()+";"+r.reason());return allocation;}

}