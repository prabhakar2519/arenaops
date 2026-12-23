package com.arena.core.play;
import java.time.*;
/** Operational deadlines never change billable elapsed time or automatically close play. */
public final class SessionDeadline {
 private SessionDeadline(){}
 public static LocalDateTime earliest(LocalDateTime planned,LocalDateTime reservation,LocalDateTime restriction){LocalDateTime end=null;for(var value:new LocalDateTime[]{planned,reservation,restriction})if(value!=null&&(end==null||value.isBefore(end)))end=value;return end;}
 public static boolean reminderDue(String timingPolicy,LocalDateTime now,LocalDateTime deadline){return "STRICT".equals(timingPolicy)&&deadline!=null&&!now.isBefore(deadline.minusMinutes(7));}
}
