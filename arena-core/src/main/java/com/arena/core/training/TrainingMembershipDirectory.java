package com.arena.core.training;

import com.arena.core.play.PlayMembership;
import com.arena.core.exception.*;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;

/** Tenant-scoped directory over purchase snapshots and the existing receipt ledger. */
@Service @Transactional @lombok.RequiredArgsConstructor
public class TrainingMembershipDirectory {
 private final EntityManager em;
 private final AcademyAuthorization auth;
 private final com.arena.core.repository.CustomerRepository customers;
 private static final String PAID="(coalesce(m.creditApplied,0)+(select coalesce(sum(p.amount),0) from AcademyPayment p where p.academyId=m.academyId and p.reference like concat('MEMBERSHIP:',str(m.id),':%')))";
 private static final String BALANCE="greatest((m.price+coalesce(m.billingAdjustment,0))-"+PAID+",0)";
 private static final String OVERDUE="exists (select c.id from AcademyFeeCharge c where c.academyId=m.academyId and c.membershipId=m.id and c.dueDate<:today and c.amount+coalesce(c.adjustmentAmount,0)>(select coalesce(sum(a.amount),0) from AcademyPaymentAllocation a where a.academyId=c.academyId and a.chargeId=c.id))";
 private static final String DUE="(select min(c.dueDate) from AcademyFeeCharge c where c.academyId=m.academyId and c.membershipId=m.id and c.amount+coalesce(c.adjustmentAmount,0)>(select coalesce(sum(a.amount),0) from AcademyPaymentAllocation a where a.academyId=c.academyId and a.chargeId=c.id))";
 private static final String LIFE="case when m.status='CANCELLED' then 'CANCELLED' when m.endsOn<:today then 'EXPIRED' when m.status='PENDING_PAYMENT' then 'PENDING_PAYMENT' when m.startsOn>:today then 'UPCOMING' else m.status end";
 private static final String FROM=" from PlayMembership m left join AcademyStudent s on s.id=m.studentId and s.academyId=m.academyId where m.academyId=:academy and m.type='TRAINING'";
 private LocalDate today(Long academy){return LocalDate.now(ZoneId.of(customers.findById(academy).map(com.arena.core.entity.CustomerEntity::getTrainingTimezone).orElse("Asia/Kolkata")));}
 private Query query(String hql,Map<String,Object> params){var q=em.createQuery(hql);params.forEach((k,v)->{if(q.getParameters().stream().anyMatch(p->k.equals(p.getName())))q.setParameter(k,v);});return q;}
 public Map<String,Object> summary(Long academy,LocalDate date){
  var params=Map.<String,Object>of("academy",academy,"today",date,"soon",date.plusDays(14));
  var result=(Object[])query("select count(m.id),count(distinct m.studentId),sum(case when "+LIFE+"='ACTIVE' then 1 else 0 end),sum(case when "+LIFE+"='PENDING_PAYMENT' then 1 else 0 end),sum(case when m.status<>'CANCELLED' and m.endsOn between :today and :soon then 1 else 0 end),sum(case when "+LIFE+"='EXPIRED' then 1 else 0 end),coalesce(sum("+BALANCE+"),0)"+FROM,params).getSingleResult();
  var stats=new LinkedHashMap<String,Object>();String[] names={"total","students","active","pending","expiring","expired","outstanding"};for(int i=0;i<names.length;i++)stats.put(names[i],result[i]==null?0:result[i]);var plans=new LinkedHashMap<String,Long>();for(var value:em.createQuery("select m.trainingPlanId,count(distinct m.studentId) from PlayMembership m where m.academyId=:academy and m.type='TRAINING' and m.trainingPlanId is not null group by m.trainingPlanId",Object[].class).setParameter("academy",academy).getResultList())plans.put(String.valueOf(value[0]),((Number)value[1]).longValue());stats.put("planStudents",plans);return stats;
 }
 private record RenewalData(Map<Long,Map<String,Object>> rows,Map<String,Object> summary) {}
 private RenewalData renewals(Long academy,LocalDate date,int window){
  var plans=new HashMap<Long,TrainingPlan>();for(var plan:em.createQuery("from TrainingPlan where academyId=:a",TrainingPlan.class).setParameter("a",academy).getResultList())plans.put(plan.getId(),plan);
  var rows=new LinkedHashMap<Long,Map<String,Object>>();long upcoming=0,seven=0,expired=0,awaiting=0,renewed=0,unpriced=0;BigDecimal value=BigDecimal.ZERO,awaitingOutstanding=BigDecimal.ZERO;
  // Actual staff expiry alerts raised by DashboardNotifications (notice key EXPIRY:<membership>:<endsOn>); no student-facing delivery exists.
  var alerts=new HashMap<String,com.arena.core.play.OperationalNotice>();for(var notice:em.createQuery("from OperationalNotice n where n.academyId=:a and n.entityType='MEMBERSHIP' and n.kind='EXPIRY'",com.arena.core.play.OperationalNotice.class).setParameter("a",academy).getResultList())alerts.put(notice.getNoticeKey(),notice);
  var settings=em.find(com.arena.core.dashboard.DashboardSettings.class,academy);int lead=settings==null?14:settings.getMembershipReminderDays();
  var all=em.createQuery("select m,r,"+PAID.replace("m.","r.")+" from PlayMembership m left join PlayMembership r on r.renewalOf=m.id and r.academyId=m.academyId and r.type='TRAINING' where m.academyId=:a and m.type='TRAINING'",Object[].class).setParameter("a",academy).getResultList();
  for(var result:all){var m=(PlayMembership)result[0];var next=(PlayMembership)result[1];var paid=(BigDecimal)result[2];String category;
   if(next!=null)category="CANCELLED".equals(next.getStatus())?"DISCONTINUED":"PENDING_PAYMENT".equals(next.getStatus())?"AWAITING_PAYMENT":"RENEWED";
   else if("CANCELLED".equals(m.getStatus()))category="DISCONTINUED";
   else if("PENDING_PAYMENT".equals(m.getStatus()))continue; // Initial activation debt is not a renewal invoice.
   else category=m.getEndsOn().isBefore(date)?"EXPIRED":"UPCOMING";
   var details=new LinkedHashMap<String,Object>();details.put("category",category);details.put("invoice",null);details.put("estimatedTuition",null);
   var alert=alerts.get("EXPIRY:"+m.getId()+":"+m.getEndsOn());details.put("reminderAt",alert==null?null:alert.getCreatedAt());details.put("reminderDueOn",null);
   if(next!=null||"DISCONTINUED".equals(category))details.put("reminderStatus","NOT_APPLICABLE");
   else if(alert!=null)details.put("reminderStatus",alert.getResolvedAt()==null?"ALERT_OPEN":"ALERT_RESOLVED");
   else{details.put("reminderStatus","NOT_RAISED");if("UPCOMING".equals(category))details.put("reminderDueOn",m.getEndsOn().minusDays(lead).isAfter(date)?m.getEndsOn().minusDays(lead):date);}
   if(next!=null){var invoice=new LinkedHashMap<String,Object>();invoice.put("membership",next);invoice.put("studentCode","");invoice.put("paid",paid);invoice.put("outstanding",next.getPayablePrice().subtract(paid).max(BigDecimal.ZERO));invoice.put("paymentStatus",paid.compareTo(next.getPayablePrice())>=0?"PAID":paid.signum()>0?"PARTIAL":"UNPAID");invoice.put("validityStatus",date.isBefore(next.getStartsOn())?"NOT_STARTED":date.isAfter(next.getEndsOn())?"EXPIRED":"VALID");invoice.put("sessionsRemaining",0);details.put("invoice",invoice);}
   var plan=plans.get(m.getTrainingPlanId());if(next==null&&plan!=null&&plan.isActive()&&!"DISCONTINUED".equals(category)){var start=m.getEndsOn().plusDays(1).isAfter(date)?m.getEndsOn().plusDays(1):date;details.put("estimatedTuition",TrainingMembershipRules.term(plan,start,m).tuition());}
   if("UPCOMING".equals(category)&&!m.getEndsOn().isAfter(date.plusDays(window))){upcoming++;if(!m.getEndsOn().isAfter(date.plusDays(7)))seven++;var estimate=(BigDecimal)details.get("estimatedTuition");if(estimate==null)unpriced++;else value=value.add(estimate);}
   if("EXPIRED".equals(category))expired++;if("AWAITING_PAYMENT".equals(category)){awaiting++;awaitingOutstanding=awaitingOutstanding.add(next.getPayablePrice().subtract(paid).max(BigDecimal.ZERO));}
   // Explicitly count active renewal TERMS starting this month, not collected revenue.
   if(next!=null&&"ACTIVE".equals(next.getStatus())&&YearMonth.from(next.getStartsOn()).equals(YearMonth.from(date)))renewed++;
   rows.put(m.getId(),details);
  }
  // Collected renewal revenue: receipts on renewal memberships only (renewalOf set), dated this month. Initial activation receipts are excluded.
  var month=YearMonth.from(date);var collected=em.createQuery("select coalesce(sum(p.amount),0) from AcademyPayment p, PlayMembership r where r.academyId=:a and r.type='TRAINING' and r.renewalOf is not null and p.academyId=r.academyId and p.reference like concat('MEMBERSHIP:',str(r.id),':%') and p.paymentDate between :start and :end",BigDecimal.class).setParameter("a",academy).setParameter("start",month.atDay(1)).setParameter("end",month.atEndOfMonth()).getSingleResult();
  var summary=new LinkedHashMap<String,Object>();summary.put("upcoming",upcoming);summary.put("expiring7",seven);summary.put("expired",expired);summary.put("awaitingPayment",awaiting);summary.put("renewedThisMonth",renewed);summary.put("estimatedValue",value);summary.put("unpriced",unpriced);summary.put("awaitingOutstanding",awaitingOutstanding);summary.put("collectedThisMonth",collected);summary.put("reminderLeadDays",lead);
  return new RenewalData(rows,summary);
 }
 public Map<String,Object> directory(Jwt jwt,Map<String,String> filters){
  var actor=auth.operations(jwt);var date=today(actor.academyId());var params=new HashMap<String,Object>();params.put("academy",actor.academyId());params.put("today",date);
  boolean renewalMode="true".equals(filters.get("renewals"));int window=30;String category=filters.getOrDefault("renewalCategory","UPCOMING");RenewalData renewalData=null;
  String from=FROM;if(renewalMode){long days=number(filters.getOrDefault("expiry","").isBlank()?"30":filters.get("expiry"));if(!Set.of(7L,14L,30L,60L).contains(days))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);window=(int)days;if(!Set.of("UPCOMING","EXPIRED","AWAITING_PAYMENT","RENEWED","DISCONTINUED").contains(category))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);renewalData=renewals(actor.academyId(),date,window);from=FROM.replace(" where m.academyId", " left join PlayMembership r on r.renewalOf=m.id and r.academyId=m.academyId and r.type='TRAINING' where m.academyId");}
  String financialPaid=renewalMode?"(case when r.id is null then "+PAID+" else "+PAID.replace("m.","r.")+" end)":PAID;
  String financialPrice=renewalMode?"coalesce(r.price+coalesce(r.billingAdjustment,0),m.price+coalesce(m.billingAdjustment,0))":"m.price+coalesce(m.billingAdjustment,0)";String financialBalance="greatest("+financialPrice+"-"+financialPaid+",0)";
  var where=new StringBuilder(from);
  if(renewalMode){var ids=new ArrayList<Long>();for(var entry:renewalData.rows().entrySet())if(category.equals(entry.getValue().get("category")))ids.add(entry.getKey());if(ids.isEmpty())where.append(" and 1=0");else{where.append(" and m.id in :renewalIds");params.put("renewalIds",ids);}if("UPCOMING".equals(category)){where.append(" and m.endsOn>=:today and m.endsOn<=:renewalEnd");params.put("renewalEnd",date.plusDays(window));}}
  String search=filters.getOrDefault("search","").strip().toLowerCase(Locale.ROOT);if(search.length()>120)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  if(!search.isEmpty()){where.append(" and (lower(m.customerName) like :search escape '!' or lower(m.planName) like :search escape '!' or lower(s.studentCode) like :search escape '!' or s.phone like :search escape '!' or s.guardianPhone like :search escape '!')");params.put("search","%"+search.replace("!","!!").replace("%","!%").replace("_","!_")+"%");}
  for(String field:List.of("sportId","trainingPlanId","studentId")){String key=field.equals("trainingPlanId")?"planId":field;String value=filters.getOrDefault(key,"");if(!value.isBlank()&&!value.equals("0")){where.append(" and m.").append(field).append("=:").append(key);params.put(key,number(value));}}
  String type=filters.getOrDefault("type","");if(!type.isBlank()){if(!Set.of("DURATION","SESSION").contains(type))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);where.append(" and coalesce(m.trainingPlanKind,'DURATION')=:type");params.put("type",type);}
  String life=filters.getOrDefault("lifecycle","");if(!life.isBlank()){if(!Set.of("ACTIVE","PENDING_PAYMENT","EXPIRED","UPCOMING","CANCELLED").contains(life))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);where.append(" and ").append(renewalMode?"(case when r.id is null then "+LIFE+" else "+LIFE.replace("m.","r.")+" end)":LIFE).append("=:life");params.put("life",life);}
  String payment=filters.getOrDefault("payment","");if(!payment.isBlank()){where.append(switch(payment){case "PAID"->" and "+financialPaid+">="+financialPrice;case "PARTIAL"->" and "+financialPaid+">0 and "+financialBalance+">0";case "UNPAID"->" and "+financialPaid+"=0 and "+financialPrice+">0";default->throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);});}
  if("true".equals(filters.get("outstanding")))where.append(" and "+financialBalance+">0");
  if("true".equals(filters.get("overdue")))where.append(" and "+(renewalMode?"((r.id is null and "+OVERDUE+") or (r.id is not null and "+OVERDUE.replace("m.","r.")+"))":OVERDUE));
  String batch=filters.getOrDefault("batchId","");if(!batch.isBlank()&&!batch.equals("0")){where.append(" and exists(select e.id from AcademyEnrollment e join TrainingBatch b on b.id=e.batchId and b.academyId=e.academyId where e.academyId=m.academyId and e.studentId=m.studentId and b.sportId=m.sportId and e.batchId=:batch and e.status='ACTIVE' and e.startDate<=:today and (e.endDate is null or e.endDate>=:today))");params.put("batch",number(batch));}
  String expiry=filters.getOrDefault("expiry","");if(!renewalMode&&!expiry.isBlank()){int days=(int)number(expiry);if(!Set.of(7,14,15,30).contains(days))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);where.append(" and m.status<>'CANCELLED' and m.endsOn<=:expiry");params.put("expiry",date.plusDays(days));if(!"true".equals(filters.get("renewals")))where.append(" and m.endsOn>=:today");}
  for(String key:List.of("from","to")){String value=filters.getOrDefault(key,"");if(!value.isBlank()){try{params.put(key,LocalDate.parse(value));}catch(Exception ex){throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}where.append(" and m.startsOn").append(key.equals("from")?">=": "<=").append(":").append(key);}}
  int page=(int)Math.min(100000,number(filters.getOrDefault("page","0"))),size=(int)Math.max(1,Math.min(100,number(filters.getOrDefault("size","25"))));
  String sort=switch(filters.getOrDefault("sort",renewalMode?"expiry":"newest")){case "student"->"lower(m.customerName),m.id desc";case "expiry"->"m.endsOn,m.id desc";case "balance"->financialBalance+" desc,m.id desc";case "newest"->"m.id desc";default->throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);};
  long total=((Number)query("select count(m.id)"+where,params).getSingleResult()).longValue();
  var result=query("select m,s.studentCode,"+PAID+",(select coalesce(sum(c.delta),0) from TrainingSessionCredit c where c.academyId=m.academyId and c.membershipId=m.id),case when "+OVERDUE+" then true else false end,"+LIFE+","+DUE+where+" order by "+sort,params).setFirstResult(page*size).setMaxResults(size).getResultList();
  var content=new ArrayList<Map<String,Object>>();for(Object value:result){var values=(Object[])value;var m=(PlayMembership)values[0];var paid=(BigDecimal)values[2];var row=new LinkedHashMap<String,Object>();row.put("membership",m);row.put("studentCode",values[1]);row.put("paid",paid);row.put("outstanding",m.getPayablePrice().subtract(paid).max(BigDecimal.ZERO));row.put("paymentStatus",paid.compareTo(m.getPayablePrice())>=0?"PAID":paid.signum()>0?"PARTIAL":"UNPAID");row.put("validityStatus",date.isBefore(m.getStartsOn())?"NOT_STARTED":date.isAfter(m.getEndsOn())?"EXPIRED":"VALID");row.put("lifecycle",values[5]);row.put("overdue",values[4]);row.put("dueDate",values[6]);row.put("sessionsRemaining",m.getTrainingSessionCredits()==null?0:m.getTrainingSessionCredits()+((Number)values[3]).intValue());
   row.put("batches",em.createQuery("select distinct b.name from AcademyEnrollment e join TrainingBatch b on b.id=e.batchId and b.academyId=e.academyId where e.academyId=:academy and e.studentId=:student and b.sportId=:sport and e.status='ACTIVE' and e.startDate<=:today and (e.endDate is null or e.endDate>=:today)",String.class).setParameter("academy",actor.academyId()).setParameter("student",m.getStudentId()).setParameter("sport",m.getSportId()).setParameter("today",date).getResultList());if(renewalMode){var details=renewalData.rows().get(m.getId());if(details.get("invoice") instanceof Map invoice)invoice.put("studentCode",values[1]);row.put("renewal",details);}content.add(row);}
  return Map.of("content",content,"totalElements",total,"page",page,"size",size,"totalPages",(total+size-1)/size,"today",date,"summary",summary(actor.academyId(),date),"canManage",true,"renewalSummary",renewalMode?renewalData.summary():Map.of());
 }
 private long number(String value){try{long n=Long.parseLong(value);if(n<0)throw new NumberFormatException();return n;}catch(NumberFormatException e){throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}}
}
