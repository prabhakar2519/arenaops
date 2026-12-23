package com.arena.core.intelligence;

import java.math.*;
import java.time.*;
import java.util.*;

/** Deterministic evidence rules. These functions never mutate source operational records. */
public final class TrainingIntelligenceRules {
 private TrainingIntelligenceRules(){}
 public record Policy(int lateStartMinutes,int earlyCompletionMinutes,int confirmationMinutes,int overrunMinutes,int minimumSessions,int consistentPercent,int lowPercent,int changePoints,int absenceThreshold,int underPercent,int nearPercent,int renewalDays,int observationDays) {
  public static Policy defaults(){return new Policy(10,10,30,15,5,85,50,15,3,40,85,30,7);}
 }
 public record Execution(LocalDate date,LocalTime starts,LocalTime ends,String status,LocalDateTime actualStart,LocalDateTime actualEnd,LocalDateTime confirmedAt,int coaches,int facilities,boolean assignmentException){}
 public static LocalDateTime end(Execution x){var end=x.date().atTime(x.ends());return !x.ends().isAfter(x.starts())?end.plusDays(1):end;}
 public static List<String> exceptions(Execution x,LocalDateTime now,Policy p){
  var out=new ArrayList<String>();if("CANCELLED".equals(x.status()))return out;
  var start=x.date().atTime(x.starts());var end=end(x);
  if(x.actualStart()==null&&now.isAfter(start.plusMinutes(p.lateStartMinutes())))out.add("UNRECORDED_START");
  if(x.actualStart()!=null&&x.actualStart().isAfter(start.plusMinutes(p.lateStartMinutes())))out.add("LATE_START");
  if(x.actualEnd()!=null&&x.actualEnd().isBefore(end.minusMinutes(p.earlyCompletionMinutes())))out.add("EARLY_COMPLETION");
  if(x.actualStart()!=null&&x.actualEnd()!=null&&Duration.between(x.actualStart(),x.actualEnd()).toMinutes()<Duration.between(start,end).toMinutes()-p.earlyCompletionMinutes())out.add("SHORTENED_DURATION");
  if(x.actualStart()!=null&&x.actualEnd()==null&&now.isAfter(end.plusMinutes(p.overrunMinutes())))out.add("MISSING_COMPLETION");
  if(x.actualEnd()!=null&&x.actualEnd().isAfter(end.plusMinutes(p.overrunMinutes()))||x.actualStart()!=null&&x.actualEnd()==null&&now.isAfter(end.plusMinutes(p.overrunMinutes())))out.add("SESSION_OVERRUN");
  if(x.actualEnd()!=null&&x.confirmedAt()==null&&now.isAfter(x.actualEnd().plusMinutes(p.confirmationMinutes())))out.add("PENDING_ATTENDANCE");
  if(x.coaches()==0)out.add("MISSING_COACH");if(x.facilities()==0)out.add("MISSING_FACILITY");
  return List.copyOf(out);
 }
 public static BigDecimal percentage(long numerator,long denominator){return denominator==0?null:BigDecimal.valueOf(numerator).multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(denominator),2,RoundingMode.HALF_UP);}
 public record Engagement(String classification,String reason,int attended,int eligible,BigDecimal rate,BigDecimal previousRate,BigDecimal change,int consecutiveAbsences){}
 public static Engagement engagement(int attended,int eligible,int previousAttended,int previousEligible,int absences,Policy p){
  var rate=percentage(attended,eligible);var before=percentage(previousAttended,previousEligible);var change=eligible>=p.minimumSessions()&&previousEligible>=p.minimumSessions()?rate.subtract(before):null;
  String label,reason;
  if(eligible<p.minimumSessions()){label="INSUFFICIENT_DATA";reason="Fewer than "+p.minimumSessions()+" eligible finalized sessions; missing registers are not absences.";}
  else if(absences>=p.absenceThreshold()||rate.compareTo(BigDecimal.valueOf(p.lowPercent()))<0){label="FOLLOW_UP_REQUIRED";reason="Low finalized attendance or consecutive confirmed unexplained absences.";}
  else if(change!=null&&change.compareTo(BigDecimal.valueOf(-p.changePoints()))<=0){label="DECLINING";reason="Finalized attendance declined by "+change.abs()+" percentage points.";}
  else if(change!=null&&change.compareTo(BigDecimal.valueOf(p.changePoints()))>=0){label="IMPROVING";reason="Finalized attendance improved by "+change+" percentage points.";}
  else if(rate.compareTo(BigDecimal.valueOf(p.consistentPercent()))>=0){label="CONSISTENT";reason="Meets the configured consistent attendance threshold.";}
  else{label="IRREGULAR";reason="Finalized attendance is below the consistent threshold.";}
  return new Engagement(label,reason,attended,eligible,rate,before,change,absences);
 }
 public static String capacity(Integer configured,long occupied,Policy p){if(configured==null||configured<=0)return "UNLIMITED_OR_UNSPECIFIED";var rate=percentage(occupied,configured);if(occupied>configured)return "OVER_CAPACITY";if(occupied==configured)return "FULL";if(rate.compareTo(BigDecimal.valueOf(p.underPercent()))<0)return "UNDERUTILIZED";return rate.compareTo(BigDecimal.valueOf(p.nearPercent()))>=0?"NEAR_CAPACITY":"HEALTHY";}
 public static BigDecimal opportunity(Integer capacity,long occupied,BigDecimal unambiguousFee){return capacity==null||capacity<=0||unambiguousFee==null?null:unambiguousFee.multiply(BigDecimal.valueOf(Math.max(0,capacity-occupied)));}
}
