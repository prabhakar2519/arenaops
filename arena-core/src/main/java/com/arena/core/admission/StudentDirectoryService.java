package com.arena.core.admission;
import com.arena.core.training.*;
import com.arena.core.students.*;
import com.arena.core.play.PlayMembership;
import com.arena.core.publicclub.ClubCustomer;
import com.arena.core.exception.*;
import jakarta.persistence.*;
import java.util.*;
import java.time.*;
import java.math.BigDecimal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional @lombok.RequiredArgsConstructor public class StudentDirectoryService    {
  private final EntityManager em;
  private final AcademyAuthorization auth;
  private final AcademyStudentService students;
  private final ObjectMapper json;
  private final com.arena.core.repository.CustomerRepository customers;
  private LocalDate today(Long academy){return LocalDate.now(ZoneId.of(customers.findById(academy).map(com.arena.core.entity.CustomerEntity::getTrainingTimezone).orElse("Asia/Kolkata")));}
  private static final String LIFE="case when m.status='CANCELLED' then 'CANCELLED' when m.endsOn<:today then 'EXPIRED' when m.status='PENDING_PAYMENT' then 'PENDING_PAYMENT' when m.startsOn>:today then 'UPCOMING' else m.status end";
  private String lifecycle(PlayMembership m,LocalDate day){return m.getStatus().equals("CANCELLED")?"CANCELLED":m.getEndsOn().isBefore(day)?"EXPIRED":m.getStatus().equals("PENDING_PAYMENT")?"PENDING_PAYMENT":m.getStartsOn().isAfter(day)?"UPCOMING":m.getStatus();}
  public Map<String,Object> directory(Jwt jwt,String search,String status,Long sport,Long batch,String membership,String enrollment,boolean outstanding,int page,int size)   {
    var actor=auth.manage(jwt);
    if(page<0||size<1||size>100||search.length()>160)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(outstanding&&!actor.operations())throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);
    String where="s.academyId=:a";
    var params=new HashMap<String,Object>();
    params.put("a",actor.academyId());
    if(!search.isBlank())   {
      where+=" and (lower(concat(s.firstName,concat(' ',s.lastName))) like :q or lower(s.studentCode) like :q or lower(s.guardianName) like :q or s.phone like :q or s.guardianPhone like :q)";
      params.put("q","%"+search.strip().toLowerCase(Locale.ROOT)+"%");
    }
    if(!status.isBlank())   {
      if(!Set.of("ACTIVE","INACTIVE").contains(status))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
      where+=" and s.status=:status";
      params.put("status",status);
    }
    if(sport!=null)   {
      where+=" and exists(select x.id from AcademyStudentSport x where x.academyId=s.academyId and x.studentId=s.id and x.sportId=:sport and x.status='ACTIVE')";
      params.put("sport",sport);
    }
    if(batch!=null)   {
      where+=" and exists(select e.id from AcademyEnrollment e where e.academyId=s.academyId and e.studentId=s.id and e.batchId=:batch and e.status='ACTIVE')";
      params.put("batch",batch);
    }
    if(!enrollment.isBlank())   {
      if(!Set.of("ENROLLED","NO_SPORT","NO_BATCH").contains(enrollment))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
      where+=enrollment.equals("NO_SPORT")?" and not exists(select x.id from AcademyStudentSport x where x.academyId=s.academyId and x.studentId=s.id and x.status='ACTIVE')":(enrollment.equals("NO_BATCH")?" and not ":" and ")+"exists(select e.id from AcademyEnrollment e where e.academyId=s.academyId and e.studentId=s.id and e.status='ACTIVE')";
    }
    if(!membership.isBlank())   {
      if(!Set.of("ACTIVE","EXPIRED","NONE","PENDING_PAYMENT","UPCOMING","FROZEN","CANCELLED").contains(membership))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
      if(membership.equals("NONE"))where+=" and not exists(select m.id from PlayMembership m where m.academyId=s.academyId and m.studentId=s.id and m.type='TRAINING')";
      else {
        where+=" and exists(select m.id from PlayMembership m where m.academyId=s.academyId and m.studentId=s.id and m.type='TRAINING' and "+LIFE+"=:membership)";
        params.put("today",today(actor.academyId()));params.put("membership",membership);
      }
    }
    if(outstanding)where+=" and (exists(select c.id from AcademyFeeCharge c where c.academyId=s.academyId and c.studentId=s.id and c.amount+coalesce(c.adjustmentAmount,0)>(select coalesce(sum(p.amount),0) from AcademyPaymentAllocation p where p.academyId=s.academyId and p.chargeId=c.id)) or exists(select m.id from PlayMembership m where m.academyId=s.academyId and m.studentId=s.id and m.type='TRAINING' and not exists(select c.id from AcademyFeeCharge c where c.academyId=m.academyId and c.membershipId=m.id) and m.price+coalesce(m.billingAdjustment,0)-coalesce(m.creditApplied,0)>(select coalesce(sum(p.amount),0) from AcademyPayment p where p.academyId=s.academyId and p.reference like concat('MEMBERSHIP:',cast(m.id as string),':%'))))";
    var query=em.createQuery("from AcademyStudent s where "+where+" order by s.firstName,s.lastName,s.id",AcademyStudent.class);
    var count=em.createQuery("select count(s) from AcademyStudent s where "+where,Long.class);
    params.forEach((k,v)->   {
      query.setParameter(k,v);count.setParameter(k,v);
    }
    );
    long total=count.getSingleResult();
    var rows=query.setFirstResult(page*size).setMaxResults(size).getResultList().stream().map(s->row(jwt,actor,s)).toList();
    return Map.of("content",rows,"totalElements",total,"totalPages",(total+size-1)/size,"number",page,"size",size,"canFinance",actor.operations());
  }
  private Map<String,Object> row(Jwt jwt,AcademyAuthorization.Actor actor,AcademyStudent s)   {
    var row=json.convertValue(students.get(jwt,s.getId()),new com.fasterxml.jackson.core.type.TypeReference<LinkedHashMap<String,Object>>()   {
    }
    );
    row.put("category",s.getCategory());
    row.put("guardianRelationship",s.getGuardianRelationship());
    row.put("guardianConsentAt",s.getGuardianConsentAt());
    row.put("batches",em.createQuery("select b.name from AcademyEnrollment e, TrainingBatch b where e.academyId=:a and e.studentId=:s and e.status='ACTIVE' and b.id=e.batchId and b.academyId=:a",String.class).setParameter("a",actor.academyId()).setParameter("s",s.getId()).getResultList());
    var ms=em.createQuery("from PlayMembership where academyId=:a and studentId=:s and type='TRAINING'",PlayMembership.class).setParameter("a",actor.academyId()).setParameter("s",s.getId()).getResultList();
    LocalDate day=today(actor.academyId());
    var lifecycleCounts=new LinkedHashMap<String,Long>();
    for(String state:List.of("ACTIVE","PENDING_PAYMENT","UPCOMING","FROZEN","EXPIRED","CANCELLED")){
      long n=ms.stream().filter(m->lifecycle(m,day).equals(state)).count();if(n>0)lifecycleCounts.put(state,n);
    }
    row.put("membershipStatus",lifecycleCounts.keySet().stream().findFirst().orElse("NONE"));
    row.put("membershipSummary",lifecycleCounts);
    if(actor.operations())   {
      var charged=em.createQuery("select coalesce(sum(amount+coalesce(adjustmentAmount,0)),0) from AcademyFeeCharge where academyId=:a and studentId=:s",BigDecimal.class).setParameter("a",actor.academyId()).setParameter("s",s.getId()).getSingleResult();
      var paid=em.createQuery("select coalesce(sum(p.amount),0) from AcademyPaymentAllocation p, AcademyFeeCharge c where p.academyId=:a and c.academyId=:a and c.studentId=:s and c.id=p.chargeId",BigDecimal.class).setParameter("a",actor.academyId()).setParameter("s",s.getId()).getSingleResult();
      var membershipDebt=ms.stream().filter(m->em.createQuery("select count(c) from AcademyFeeCharge c where c.academyId=:a and c.membershipId=:m",Long.class).setParameter("a",actor.academyId()).setParameter("m",m.getId()).getSingleResult()==0).map(m->m.getPayablePrice().subtract(membershipPaid(actor.academyId(),m.getId()).add(Objects.requireNonNullElse(m.getCreditApplied(),BigDecimal.ZERO))).max(BigDecimal.ZERO)).reduce(BigDecimal.ZERO,BigDecimal::add);
      row.put("outstandingFees",charged.subtract(paid).max(BigDecimal.ZERO).add(membershipDebt));
      row.put("overdueFees",em.createQuery("select coalesce(sum(greatest(c.amount+coalesce(c.adjustmentAmount,0)-(select coalesce(sum(p.amount),0) from AcademyPaymentAllocation p where p.academyId=c.academyId and p.chargeId=c.id),0)),0) from AcademyFeeCharge c where c.academyId=:a and c.studentId=:s and c.dueDate<:day",BigDecimal.class).setParameter("a",actor.academyId()).setParameter("s",s.getId()).setParameter("day",day).getSingleResult());
    }
    return row;
  }
  public List<Map<String,Object>> trainingFees(Jwt jwt,Long id) {
    var a=auth.operations(jwt);
    students.get(jwt,id);
    return em.createQuery("from PlayMembership where academyId=:a and studentId=:s and type='TRAINING' order by id desc",PlayMembership.class).setParameter("a",a.academyId()).setParameter("s",id).setMaxResults(100).getResultList().stream().map(m-> {
      var paid=membershipPaid(a.academyId(),m.getId()).add(Objects.requireNonNullElse(m.getCreditApplied(),BigDecimal.ZERO));var out=new LinkedHashMap<String,Object>();out.put("membership",m);out.put("paidAmount",paid);out.put("outstanding",m.getPayablePrice().subtract(paid).max(BigDecimal.ZERO));return (Map<String,Object>)out;
    }
    ).toList();
  }
  private BigDecimal membershipPaid(Long academy,Long membership) {
    return em.createQuery("select coalesce(sum(p.amount),0) from AcademyPayment p where p.academyId=:a and p.reference like :r",BigDecimal.class).setParameter("a",academy).setParameter("r","MEMBERSHIP:"+membership+":%").getSingleResult();
  }
  public Map<String,Long> metrics(Jwt jwt,LocalDate since)   {
    var a=auth.manage(jwt);
    var result=new LinkedHashMap<String,Long>();
    for(var entry:Map.of("total","","active"," and s.status='ACTIVE'","awaitingEnrollment"," and not exists(select x.id from AcademyStudentSport x where x.studentId=s.id and x.academyId=s.academyId and x.status='ACTIVE')","withoutBatch"," and not exists(select e.id from AcademyEnrollment e where e.studentId=s.id and e.academyId=s.academyId and e.status='ACTIVE')","expiredMemberships"," and exists(select m.id from PlayMembership m where m.studentId=s.id and m.academyId=s.academyId and m.type='TRAINING' and m.endsOn<current_date)").entrySet())result.put(entry.getKey(),em.createQuery("select count(s) from AcademyStudent s where s.academyId=:a"+entry.getValue(),Long.class).setParameter("a",a.academyId()).getSingleResult());
    result.put("newRegistrations",em.createQuery("select count(s) from AcademyStudent s where s.academyId=:a and s.createdAt>=:since",Long.class).setParameter("a",a.academyId()).setParameter("since",(since==null?LocalDate.now().withDayOfMonth(1):since).atStartOfDay()).getSingleResult());
    return result;
  }
  public List<ClubCustomer> people(Jwt jwt,String q)   {
    var a=auth.manage(jwt);
    if(q.length()<2)return List.of();
    return em.createQuery("from ClubCustomer where academyId=:a and deletedAt is null and (lower(name) like :q or mobile like :q) order by name",ClubCustomer.class).setParameter("a",a.academyId()).setParameter("q","%"+q.toLowerCase(Locale.ROOT)+"%").setMaxResults(20).getResultList();
  }
  public List<Map<String,Object>> guardians(Jwt jwt,String phone)   {
    var a=auth.manage(jwt);
    if(phone.length()<5)return List.of();
    return em.createQuery("from AcademyStudent where academyId=:a and guardianPhone=:p and guardianName is not null order by id",AcademyStudent.class).setParameter("a",a.academyId()).setParameter("p",phone).setMaxResults(10).getResultList().stream().map(s->   {
      var m=new LinkedHashMap<String,Object>();m.put("name",s.getGuardianName());m.put("phone",s.getGuardianPhone());m.put("email",s.getGuardianEmail());m.put("relationship",s.getGuardianRelationship());return (Map<String,Object>)m;
    }
    ).distinct().toList();
  }
  public List<Map<String,Object>> batches(Jwt jwt)   {
    var a=auth.manage(jwt);
    return em.createQuery("from TrainingBatch where academyId=:a and status='ACTIVE' order by name",TrainingBatch.class).setParameter("a",a.academyId()).setMaxResults(500).getResultList().stream().map(b->   {
      var m=new LinkedHashMap<String,Object>();m.put("id",b.getId());m.put("sportId",b.getSportId());m.put("name",b.getName());m.put("level",b.getLevel());m.put("capacity",b.getCapacity());m.put("students",em.createQuery("select count(e) from AcademyEnrollment e where e.academyId=:a and e.batchId=:b and e.status='ACTIVE'",Long.class).setParameter("a",a.academyId()).setParameter("b",b.getId()).getSingleResult());m.put("schedules",em.createQuery("from BatchSchedule where batchId=:b and active=true order by dayOfWeek,startTime",BatchSchedule.class).setParameter("b",b.getId()).getResultList());m.put("coaches",em.createQuery("select name from AcademyStaff where academyId=:a and id in :ids",String.class).setParameter("a",a.academyId()).setParameter("ids",b.getCoachIds().isEmpty()?Set.of(-1L):b.getCoachIds()).getResultList());m.put("facilities",em.createQuery("select name from AcademyPlayArea where academyId=:a and id in :ids",String.class).setParameter("a",a.academyId()).setParameter("ids",b.getFacilityIds().isEmpty()?Set.of(-1L):b.getFacilityIds()).getResultList());return (Map<String,Object>)m;
    }
    ).toList();
  }
}
