package com.arena.core.admission;
import com.arena.core.students.*;
import com.arena.core.training.*;
import com.arena.core.migration.StudentSourceIdentity;
import com.arena.core.exception.*;
import com.arena.core.facility.FacilityFailure;
import jakarta.persistence.*;
import jakarta.validation.*;
import java.time.*;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional @lombok.RequiredArgsConstructor public class StudentAdmissionService    {
  private final EntityManager em;
  private final AcademyAuthorization auth;
  private final AcademyStudentService students;
  private final TrainingOperationsService operations;
  private final TrainingAcademyService training;
  private final Validator validator;
  private final ObjectMapper json;
  public record Choice(Long sportId,Long batchId,Long planId,LocalDate startsOn)   {
  }
  public record Admission(@Valid @jakarta.validation.constraints.NotNull StudentContracts.Request student,String category,String guardianRelationship,boolean guardianConsent,List<Choice> training)   {
  }
  public static void invalid(String field,String message)   {
    throw new FacilityFailure(ErrorCode.INVALID_REQUEST,"ADMISSION_VALIDATION",Map.of(field,message),List.of());
  }
  public void validate(Admission request)   {
    if(request==null||request.student()==null)invalid("student","Student information is required.");
    var r=request.student();
    var violations=validator.validate(r);
    if(!violations.isEmpty())invalid("student","Review required names, field lengths, email addresses and birth date.");
    String category=request.category()==null?"UNSPECIFIED":request.category();
    if(!Set.of("CHILD","ADULT","UNSPECIFIED").contains(category))invalid("category","Choose Child, Adult or Not recorded.");
    if(r.dateOfBirth()!=null)   {
      int age=Period.between(r.dateOfBirth(),LocalDate.now()).getYears();
      if(r.dateOfBirth().isAfter(LocalDate.now())||age>120)invalid("dateOfBirth","Enter a valid birth date.");
      if(!"UNSPECIFIED".equals(category)&&((age<18)!=category.equals("CHILD")))invalid("category","Student category must agree with the supplied birth date.");
    }
    boolean minor="CHILD".equals(category)||r.dateOfBirth()!=null&&Period.between(r.dateOfBirth(),LocalDate.now()).getYears()<18;
    if(minor&&(blank(r.guardianName())||blank(r.guardianPhone())||blank(request.guardianRelationship())||!request.guardianConsent()))invalid("guardian","A child needs a guardian name, phone, relationship and recorded guardian authorization.");
    if(request.guardianRelationship()!=null&&request.guardianRelationship().length()>100)invalid("guardianRelationship","Relationship must not exceed 100 characters.");
    if(request.training()!=null&&request.training().size()>20)invalid("training","Choose at most 20 sport assignments.");
  }
  public StudentContracts.Response admit(Jwt jwt,Admission request,UUID requestKey)   {
    var actor=auth.require(jwt,"REGISTER_STUDENTS");
    validate(request);
    String fingerprint=hash(request);
    String key="ADMISSION:"+requestKey;
    var existing=em.createQuery("from StudentSourceIdentity where academyId=:a and sourceSystem='ARENAOPS_ADMISSION' and recordKey=:k",StudentSourceIdentity.class).setParameter("a",actor.academyId()).setParameter("k",key).getResultList();
    if(!existing.isEmpty())   {
      if(!fingerprint.equals(existing.get(0).getFingerprint()))throw new ArenaOpsException(ErrorCode.REQUEST_ALREADY_USED);
      return students.registrationResult(jwt,existing.get(0).getStudentId());
    }
    var r=request.student();
    var sportIds=new LinkedHashSet<Long>(r.sportIds()==null?List.of():r.sportIds());
    for(var choice:request.training()==null?List.<Choice>of():request.training())   {
      if(choice.sportId()==null)invalid("sport","Choose a registered training sport.");
      sportIds.add(choice.sportId());
      var sport=em.find(AcademySport.class,choice.sportId());
      if(sport==null||!actor.academyId().equals(sport.getAcademyId())||!sport.isActive()||!sport.isTraining())invalid("sport","Choose an active training sport in this academy.");
    }
    var combined=new StudentContracts.Request(r.firstName(),r.lastName(),r.dateOfBirth(),r.gender(),r.email(),r.phone(),r.guardianName(),r.guardianPhone(),r.guardianEmail(),r.address(),r.emergencyContact(),r.notes(),new ArrayList<>(sportIds),r.status(),r.version(),r.customerId());
    var student=students.create(jwt,combined);
    var entity=em.find(AcademyStudent.class,student.id());
    entity.setCategory(request.category());
    entity.setGuardianRelationship(request.guardianRelationship());
    if(request.guardianConsent())   {
      entity.setGuardianConsentAt(Instant.now());
      entity.setGuardianConsentBy(actor.user().getUsername());
    }
    for(var choice:request.training()==null?List.<Choice>of():request.training())   {
      Long membership=null;
      LocalDate from=choice.startsOn()==null?LocalDate.now():choice.startsOn();
      if(choice.planId()!=null)   {
        var plan=em.find(TrainingPlan.class,choice.planId());
        if(plan==null||!choice.sportId().equals(plan.getSportId())||!actor.academyId().equals(plan.getAcademyId()))invalid("membership","Membership plan must match the selected sport.");
        membership=training.assign(jwt,new TrainingAcademyContracts.Assignment(student.id(),choice.planId(),from),UUID.nameUUIDFromBytes((requestKey+":"+choice.sportId()).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString()).membership().getId();
      }
      if(choice.batchId()!=null)   {
        var batch=em.find(TrainingBatch.class,choice.batchId());
        if(batch==null||!choice.sportId().equals(batch.getSportId())||!actor.academyId().equals(batch.getAcademyId()))invalid("batch","The batch must belong to the selected sport.");
        operations.enroll(jwt,new TrainingOperationsContracts.Enroll(student.id(),choice.batchId(),from,null,membership));
      }
    }
    var link=new StudentSourceIdentity();
    link.setAcademyId(actor.academyId());
    link.setSourceSystem("ARENAOPS_ADMISSION");
    link.setRecordKey(key);
    link.setFingerprint(fingerprint);
    link.setStudentId(student.id());
    em.persist(link);
    em.flush();
    return students.registrationResult(jwt,student.id());
  }
  public StudentContracts.Response update(Jwt jwt,Long id,Admission request)   {
    var actor=auth.require(jwt,"UPDATE_STUDENTS");
    validate(request);
    students.update(jwt,id,request.student());
    var entity=em.find(AcademyStudent.class,id);
    entity.setCategory(request.category());
    entity.setGuardianRelationship(request.guardianRelationship());
    if(request.guardianConsent())   {
      entity.setGuardianConsentAt(Instant.now());
      entity.setGuardianConsentBy(actor.user().getUsername());
    }
    return students.get(jwt,id);
  }
  private boolean blank(String value)   {
    return value==null||value.isBlank();
  }
  public String hash(Object value)   {
    try   {
      return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(value)));
    }
    catch(Exception e)   {
      throw new IllegalArgumentException("Unable to fingerprint the request.");
    }
  }
}
