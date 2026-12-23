package com.arena.core.students;

import static com.arena.core.students.StudentContracts.*;

import com.arena.core.exception.ArenaOpsException;
import com.arena.core.exception.ErrorCode;
import com.arena.core.training.AcademyAuthorization;
import com.arena.core.training.AcademySport;
import com.arena.core.training.AcademySportRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class AcademyStudentService {
  @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.publicclub.ClubCustomerRepository people;
  @org.springframework.beans.factory.annotation.Autowired(required=false) private AcademyEnrollmentRepository enrollments;
  @org.springframework.beans.factory.annotation.Autowired(required=false) private com.arena.core.training.TrainingBatchRepository batches;
  private final AcademyAuthorization authorization;
  private final AcademyStudentRepository students;
  private final AcademyStudentSportRepository studentSports;
  private final AcademySportRepository sports;

  public AcademyStudentService(
      AcademyAuthorization authorization,
      AcademyStudentRepository students,
      AcademyStudentSportRepository studentSports,
      AcademySportRepository sports) {
    this.authorization = authorization;
    this.students = students;
    this.studentSports = studentSports;
    this.sports = sports;
  }

  public Page<Response> list(Jwt jwt, String search, String status, int page, int size) {
    Long academyId = authorization.manage(jwt).academyId();
    if (page < 0 || size < 1 || size > 100) throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if (status != null && !Set.of("ACTIVE", "INACTIVE").contains(status.toUpperCase(Locale.ROOT))) {
      throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    }
    Specification<AcademyStudent> scope = (root, query, cb) -> cb.equal(root.get("academyId"), academyId);
    if (status != null && !status.isBlank()) {
      String normalizedStatus = status.toUpperCase(Locale.ROOT);
      scope = scope.and((root, query, cb) -> cb.equal(root.get("status"), normalizedStatus));
    }
    if (search != null && !search.isBlank()) {
      String term = "%" + escape(search.strip().toLowerCase(Locale.ROOT)) + "%";
      scope = scope.and((root, query, cb) -> cb.or(
          cb.like(cb.lower(root.get("studentCode")), term, '\\'),
          cb.like(cb.lower(root.get("firstName")), term, '\\'),
          cb.like(cb.lower(root.get("lastName")), term, '\\'),
          cb.like(cb.lower(root.get("email")), term, '\\'),
          cb.like(cb.lower(root.get("phone")), term, '\\'),
          cb.like(cb.lower(root.get("guardianPhone")), term, '\\'),
          cb.like(cb.lower(root.get("guardianName")), term, '\\')));
    }
    Page<AcademyStudent> results = students.findAll(scope,
        PageRequest.of(page, size, Sort.by("lastName").and(Sort.by("firstName")).and(Sort.by("id"))));
    return results.map(this::response);
  }

  public List<AcademyStudentSport> sportHistory(Jwt jwt,Long id){var a=authorization.manage(jwt);student(id,a.academyId());return studentSports.findByStudentIdAndAcademyIdOrderBySportId(id,a.academyId());}
  public Response get(Jwt jwt, Long id) {
    var actor=authorization.require(jwt,"UPDATE_STUDENTS");requireAssigned(actor,id);
    return response(student(id, actor.academyId()));
  }

  public Response registrationResult(Jwt jwt,Long id){var a=authorization.require(jwt,"REGISTER_STUDENTS");var s=student(id,a.academyId());if(!a.manager()&&!a.user().getUsername().equals(s.getCreatedBy()))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);return response(s);}

  public Response create(Jwt jwt, Request request) {
    var actor = authorization.require(jwt,"REGISTER_STUDENTS");
    validateSports(request.sportIds(), actor.academyId());
    AcademyStudent student = new AcademyStudent();
    student.setAcademyId(actor.academyId());
    apply(student, request, "ACTIVE");
    student.setStudentCode("TMP-" + UUID.randomUUID().toString().replace("-", "").substring(0, 20));
    student.setCreatedBy(actor.user().getUsername());
    student.setUpdatedBy(actor.user().getUsername());
    syncPerson(student,request);
    students.saveAndFlush(student);
    student.setStudentCode("STU-%06d".formatted(student.getId()));
    studentSports.saveAll(links(request.sportIds(), student));
    return response(students.saveAndFlush(student));
  }

  public Response update(Jwt jwt, Long id, Request request) {
    var actor = authorization.require(jwt,"UPDATE_STUDENTS");
    requireAssigned(actor,id);
    AcademyStudent student = student(id, actor.academyId());
    if (request.version() == null || !request.version().equals(student.getVersion())) {
      throw new ArenaOpsException(ErrorCode.RECORD_CHANGED);
    }
    validateSports(request.sportIds(), actor.academyId());
    apply(student, request, student.getStatus());
    syncPerson(student,request);
    student.setUpdatedBy(actor.user().getUsername());
    var existing=studentSports.findByStudentIdAndAcademyIdOrderBySportId(id,actor.academyId());
    var requested=request.sportIds()==null?List.<Long>of():request.sportIds();
    for(var link:existing)if("ACTIVE".equals(link.getStatus())&&!requested.contains(link.getSportId())){link.setStatus("ENDED");link.setEndedOn(java.time.LocalDate.now());studentSports.save(link);if(enrollments!=null&&batches!=null)for(var e:enrollments.findByAcademyIdAndStudentIdOrderByCreatedAtDesc(actor.academyId(),id))if("ACTIVE".equals(e.getStatus())&&batches.findById(e.getBatchId()).filter(b->b.getSportId().equals(link.getSportId())).isPresent()){e.setStatus(e.getStartDate().isAfter(java.time.LocalDate.now())?"CANCELLED":"ENDED");e.setEndDate(e.getStartDate().isAfter(java.time.LocalDate.now())?e.getStartDate():java.time.LocalDate.now());enrollments.save(e);}}
    for(Long sportId:requested)if(existing.stream().noneMatch(link->link.getSportId().equals(sportId)&&"ACTIVE".equals(link.getStatus()))) {
      studentSports.save(new AcademyStudentSport(actor.academyId(),id,sportId));
    }
    return response(students.saveAndFlush(student));
  }

  private void apply(AcademyStudent student, Request request, String currentStatus) {
    student.setFirstName(request.firstName().strip());
    student.setLastName(request.lastName()==null?"":request.lastName().strip());
    student.setDateOfBirth(request.dateOfBirth());
    student.setGender(clean(request.gender()));
    student.setEmail(clean(request.email()));
    student.setPhone(clean(request.phone()));
    student.setGuardianName(clean(request.guardianName()));
    student.setGuardianPhone(clean(request.guardianPhone()));
    student.setGuardianEmail(clean(request.guardianEmail()));
    student.setAddress(clean(request.address()));
    student.setEmergencyContact(clean(request.emergencyContact()));
    student.setNotes(clean(request.notes()));
    String status = request.status() == null || request.status().isBlank() ? currentStatus : request.status().toUpperCase(Locale.ROOT);
    if (!Set.of("ACTIVE", "INACTIVE").contains(status)) throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    student.setStatus(status);
  }

  private void validateSports(List<Long> sportIds, Long academyId) {
    if (sportIds == null || sportIds.isEmpty()) return;
    Set<Long> unique = new HashSet<>(sportIds);
    if (unique.size() != sportIds.size()) throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    for (Long id : unique) {
      AcademySport sport = sports.findById(id).orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
      if (!academyId.equals(sport.getAcademyId()) || !sport.isActive()) {
        throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);
      }
    }
  }

  private List<AcademyStudentSport> links(List<Long> sportIds, AcademyStudent student) {
    if (sportIds == null) return List.of();
    return sportIds.stream().map(id -> new AcademyStudentSport(student.getAcademyId(), student.getId(), id)).toList();
  }

  private Response response(AcademyStudent student) {
    var person=people==null||student.getCustomerId()==null?null:people.findById(student.getCustomerId()).filter(p->student.getAcademyId().equals(p.getAcademyId())).orElse(null);
    String first=student.getFirstName(),last=student.getLastName();
    if(person!=null&&person.getName()!=null&&!person.getName().equals(first+" "+last)){var parts=person.getName().split(" ",2);first=parts[0];last=parts.length>1?parts[1]:"";}
    List<Long> sportIds = studentSports.findByStudentIdAndAcademyIdOrderBySportId(student.getId(), student.getAcademyId())
        .stream().filter(link->"ACTIVE".equals(link.getStatus())).map(AcademyStudentSport::getSportId).toList();
    return new Response(student.getId(), student.getStudentCode(), first, last,
        person==null?student.getDateOfBirth():person.getDateOfBirth(), person==null?student.getGender():person.getGender(), person==null?student.getEmail():person.getEmail(), person==null?student.getPhone():person.getMobile(), person==null?student.getGuardianName():person.getGuardianName(),
        person==null?student.getGuardianPhone():person.getGuardianPhone(), person==null?student.getGuardianEmail():person.getGuardianEmail(), person==null?student.getAddress():person.getAddress(), person==null?student.getEmergencyContact():person.getEmergencyContact(),
        student.getNotes(), student.getStatus(), sportIds, student.getCreatedAt(), student.getVersion(),student.getCustomerId(),student.getCategory(),student.getGuardianRelationship(),student.getGuardianConsentAt());
  }

  private void requireAssigned(AcademyAuthorization.Actor a,Long student){if(a.manager())return;if(enrollments==null||batches==null||a.membership()==null||enrollments.findByAcademyIdAndStudentIdOrderByCreatedAtDesc(a.academyId(),student).stream().noneMatch(e->batches.findById(e.getBatchId()).map(b->b.getCoachIds().contains(a.membership().getId())).orElse(false)))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);}
  private AcademyStudent student(Long id, Long academyId) {
    return students.findByIdAndAcademyId(id, academyId)
        .orElseThrow(() -> new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
  }

  private void syncPerson(AcademyStudent s,Request r){
    if(people==null)return;
    if(s.getCustomerId()!=null&&r.customerId()!=null&&!s.getCustomerId().equals(r.customerId()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    Long id=s.getCustomerId()!=null?s.getCustomerId():r.customerId();
    var p=id==null?new com.arena.core.publicclub.ClubCustomer():people.locked(s.getAcademyId(),id).filter(v->v.getDeletedAt()==null).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));
    if(id!=null && s.getId()==null && students.findAll((root,q,cb)->cb.and(cb.equal(root.get("academyId"),s.getAcademyId()),cb.equal(root.get("customerId"),id))).size()>0)throw new ArenaOpsException(ErrorCode.STUDENT_CUSTOMER_EXISTS);
    if(id!=null&&s.getId()==null){
      if(s.getPhone()==null)s.setPhone(p.getMobile());
      if(s.getEmail()==null)s.setEmail(p.getEmail());
      if(s.getDateOfBirth()==null)s.setDateOfBirth(p.getDateOfBirth());
      if(s.getGender()==null)s.setGender(p.getGender());
      if(s.getAddress()==null)s.setAddress(p.getAddress());
      if(s.getEmergencyContact()==null)s.setEmergencyContact(p.getEmergencyContact());
      if(s.getGuardianName()==null)s.setGuardianName(p.getGuardianName());
      if(s.getGuardianPhone()==null)s.setGuardianPhone(p.getGuardianPhone());
      if(s.getGuardianEmail()==null)s.setGuardianEmail(p.getGuardianEmail());
    }
    p.setAcademyId(s.getAcademyId());if(id==null){p.setIdentityKey("PERSON:"+UUID.randomUUID());p.setCreatedAt(java.time.Instant.now());}
    p.setName(s.getFirstName()+" "+s.getLastName());p.setMobile(s.getPhone());p.setEmail(s.getEmail());p.setDateOfBirth(s.getDateOfBirth());p.setGender(s.getGender());p.setAddress(s.getAddress());p.setEmergencyContact(s.getEmergencyContact());p.setGuardianName(s.getGuardianName());p.setGuardianPhone(s.getGuardianPhone());p.setGuardianEmail(s.getGuardianEmail());p.setUpdatedAt(java.time.Instant.now());
    s.setCustomerId(people.saveAndFlush(p).getId());
  }

  private String clean(String value) {
    return value == null || value.isBlank() ? null : value.strip();
  }

  private String escape(String value) {
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
  }
}