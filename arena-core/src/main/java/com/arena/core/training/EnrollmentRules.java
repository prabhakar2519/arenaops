package com.arena.core.training;
import com.arena.core.students.AcademyEnrollment;
import java.time.LocalDate;import java.util.*;
/** Date-inclusive assignment capacity, including scheduled future changes. */
public final class EnrollmentRules {
 private EnrollmentRules(){}
 public static long maximum(List<AcademyEnrollment> rows,LocalDate from,LocalDate to){
  var assignments=rows.stream().filter(e->!"CANCELLED".equals(e.getStatus())).toList();
  var until=to==null?LocalDate.MAX:to;var points=new TreeSet<LocalDate>();points.add(from);
  for(var e:assignments)if(!e.getStartDate().isAfter(until)&&(e.getEndDate()==null||!e.getEndDate().isBefore(from)))points.add(e.getStartDate().isBefore(from)?from:e.getStartDate());
  return points.stream().mapToLong(day->assignments.stream().filter(e->!e.getStartDate().isAfter(day)&&(e.getEndDate()==null||!e.getEndDate().isBefore(day))).count()).max().orElse(0);
 }
 public static boolean conflict(BatchSchedule a,BatchSchedule b,LocalDate from,LocalDate to){
  if(!ScheduleRules.overlaps(a,b))return false;
  var start=from;if(a.getEffectiveFrom().isAfter(start))start=a.getEffectiveFrom();if(b.getEffectiveFrom().isAfter(start))start=b.getEffectiveFrom();var end=to==null?LocalDate.MAX:to;
  if(a.getEffectiveTo()!=null&&a.getEffectiveTo().isBefore(end))end=a.getEffectiveTo();if(b.getEffectiveTo()!=null&&b.getEffectiveTo().isBefore(end))end=b.getEffectiveTo();
  return !start.isAfter(end)&&!start.plusDays(Math.floorMod(a.getDayOfWeek()-start.getDayOfWeek().getValue(),7)).isAfter(end);
 }
}
