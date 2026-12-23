package com.arena.core.dashboard;
import java.time.*;import java.time.temporal.*;import java.util.*;
/** Academy-local inclusive dates and exclusive timestamps; current periods compare elapsed time. */
public record DashboardPeriod(LocalDateTime from,LocalDateTime to,LocalDateTime previousFrom,LocalDateTime previousTo,String granularity) {
 public static DashboardPeriod resolve(String preset,LocalDate begin,LocalDate finish,LocalDateTime now){
  LocalDate today=now.toLocalDate(),from,to,previousStart,previousEnd;
  switch(Objects.requireNonNullElse(preset,"TODAY")){
   case "TODAY"->{from=to=today;previousStart=previousEnd=today.minusDays(1);}
   case "YESTERDAY"->{from=to=today.minusDays(1);previousStart=previousEnd=today.minusDays(2);}
   case "WEEK"->{from=today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));to=from.plusDays(6);previousStart=from.minusWeeks(1);previousEnd=from.minusDays(1);}
   case "LAST_WEEK"->{from=today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(1);to=from.plusDays(6);previousStart=from.minusWeeks(1);previousEnd=from.minusDays(1);}
   case "MONTH"->{from=today.withDayOfMonth(1);to=from.with(TemporalAdjusters.lastDayOfMonth());previousStart=from.minusMonths(1);previousEnd=from.minusDays(1);}
   case "LAST_MONTH"->{from=today.withDayOfMonth(1).minusMonths(1);to=from.with(TemporalAdjusters.lastDayOfMonth());previousStart=from.minusMonths(1);previousEnd=from.minusDays(1);}
   case "YEAR"->{from=today.withDayOfYear(1);to=from.with(TemporalAdjusters.lastDayOfYear());previousStart=from.minusYears(1);previousEnd=from.minusDays(1);}
   case "CUSTOM"->{if(begin==null||finish==null)throw new IllegalArgumentException("Choose both dates");from=begin;to=finish;long days=ChronoUnit.DAYS.between(from,to)+1;previousStart=from.minusDays(days);previousEnd=from.minusDays(1);}
   default->throw new IllegalArgumentException("Unsupported date range");
  }
  long days=ChronoUnit.DAYS.between(from,to)+1;if(days<1||days>366||from.isAfter(today))throw new IllegalArgumentException("Choose a range of at most 366 days, starting on or before today");
  var start=from.atStartOfDay();var end=to.isBefore(today)?to.plusDays(1).atStartOfDay():now;
  var prior=previousStart.atStartOfDay();var priorEnd=previousEnd.plusDays(1).atStartOfDay();if(!to.isBefore(today)){var equivalent=prior.plus(Duration.between(start,end));if(equivalent.isBefore(priorEnd))priorEnd=equivalent;}
  long elapsed=Math.max(1,(Duration.between(start,end).getSeconds()+86399)/86400);return new DashboardPeriod(start,end,prior,priorEnd,elapsed<=1?"hour":elapsed<=62?"day":elapsed<=180?"week":"month");
 }
 public DashboardPeriod aggregate(String requested){if(requested==null||requested.isBlank()||"AUTO".equals(requested))return this;if(!Set.of("hour","day","week","month","year").contains(requested))throw new IllegalArgumentException("Unsupported chart interval");if("hour".equals(requested)&&Duration.between(from,to).toDays()>14)throw new IllegalArgumentException("Hourly charts support up to 14 days");return new DashboardPeriod(from,to,previousFrom,previousTo,requested);}

}
