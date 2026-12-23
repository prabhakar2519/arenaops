package com.arena.core.training;
import com.arena.core.play.PlayMembership;
import java.time.*;import java.time.temporal.ChronoUnit;import java.math.*;import java.util.*;
/** Pure quote and eligibility rules; saved memberships retain their purchase snapshot. */
public final class TrainingMembershipRules {
 private TrainingMembershipRules(){}
 public record Term(LocalDate startsOn,LocalDate endsOn,LocalDate anchor,int cycle,BigDecimal tuition){}
 public static Set<Long> batchIds(String value){if(value==null||value.isBlank())return Set.of();var ids=new LinkedHashSet<Long>();for(String v:value.split(","))ids.add(Long.valueOf(v));return ids;}
 public static String batchIds(Set<Long> ids){return ids==null?null:ids.stream().sorted().map(String::valueOf).collect(java.util.stream.Collectors.joining(","));}
 public static boolean coversMembership(PlayMembership candidate,Long linked,List<PlayMembership> all){if(linked==null)return true;var byId=new HashMap<Long,PlayMembership>();for(var m:all)byId.put(m.getId(),m);var visited=new HashSet<Long>();for(var m=candidate;m!=null&&visited.add(m.getId());m=byId.get(m.getRenewalOf()))if(linked.equals(m.getId()))return true;return false;}
 public static boolean eligible(PlayMembership m,TrainingBatch batch){if(m.getTrainingPlanKind()==null)return true;if(!Objects.equals(m.getSportId(),batch.getSportId()))return false;return switch(Objects.toString(m.getTrainingEligibilityScope(),"SPORT")){case "LEVEL"->m.getTrainingLevel()!=null&&m.getTrainingLevel().equalsIgnoreCase(Objects.toString(batch.getLevel(),""));case "BATCH"->batchIds(m.getTrainingEligibleBatches()).contains(batch.getId());default->true;};}
 public static Term term(TrainingPlan p,LocalDate starts,PlayMembership previous){
  if(p.getDurationMonths()==null||"SESSION".equals(p.getPlanKind()))return new Term(starts,starts.plusDays(p.getValidityDays()-1),starts,0,p.getPrice());
  int months=p.getDurationMonths();boolean calendar="CALENDAR".equals(p.getBillingMode());LocalDate anchor=calendar?starts.withDayOfMonth(1):starts;int cycle=0;
  if(previous!=null&&Objects.equals(previous.getTrainingDurationMonths(),months)&&Objects.equals(previous.getTrainingBillingMode(),p.getBillingMode())&&previous.getTrainingBillingAnchor()!=null&&starts.equals(previous.getEndsOn().plusDays(1))){anchor=previous.getTrainingBillingAnchor();cycle=Objects.requireNonNullElse(previous.getTrainingCycleIndex(),0)+1;}
  var cycleStart=anchor.plusMonths((long)months*cycle);var exclusive=anchor.plusMonths((long)months*(cycle+1));var fee=p.getPrice();
  if(calendar&&!starts.equals(cycleStart)){long whole=ChronoUnit.DAYS.between(cycleStart,exclusive);long used=ChronoUnit.DAYS.between(starts,exclusive);fee=fee.multiply(BigDecimal.valueOf(used)).divide(BigDecimal.valueOf(whole),2,RoundingMode.HALF_UP);}
  return new Term(starts,exclusive.minusDays(1),anchor,cycle,fee.setScale(2,RoundingMode.HALF_UP));
 }
}
