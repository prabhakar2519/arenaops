package com.arena.core.actions;

import static com.arena.core.actions.ActionCentreContracts.*;
import java.time.*;import java.util.*;
/** Ordering, never a second billing, attendance or reservation rule engine. */
public final class ActionCentreRules {
 private ActionCentreRules(){}
 public static String priority(String source,LocalDateTime deadline,LocalDateTime now){
  if("CHECKIN".equals(source)||"CONFLICT".equals(source)||"SESSION_DEADLINE".equals(source)&&deadline!=null&&!deadline.isAfter(now.plusMinutes(7)))return "URGENT";
  return "RENEWAL".equals(source)||"FOLLOW_UP".equals(source)&&deadline!=null&&deadline.isAfter(now)?"UPCOMING":"REVIEW";
 }
 public static Comparator<Item> order(){return Comparator.comparingInt((Item r)->switch(r.getPriority()){case "URGENT"->0;case "REVIEW"->1;default->2;}).thenComparing(Item::getDeadline,Comparator.nullsLast(Comparator.naturalOrder())).thenComparing(Item::getCreatedAt,Comparator.nullsLast(Comparator.naturalOrder())).thenComparing(Item::getId);}
 public static boolean matches(Item r,Filter f,Long staff){
  if(!"ALL".equals(f.priority())&&!f.priority().equals(r.getPriority())||!"ALL".equals(f.category())&&!f.category().equals(r.getCategory()))return false;
  if("MY".equals(f.ownership())&&(staff==null||r.getAssignees().stream().noneMatch(a->staff.equals(a.staffId())))||"SHARED".equals(f.ownership())&&!"SHARED".equals(r.getOwnership()))return false;
  if("PENDING".equals(f.lifecycle())&&!"PENDING".equals(r.getState())||"HISTORY".equals(f.lifecycle())&&"PENDING".equals(r.getState()))return false;
  String term=Objects.requireNonNullElse(f.search(),"").strip().toLowerCase(Locale.ROOT);return term.isEmpty()||(r.getTitle()+" "+r.getExplanation()+" "+r.getReference()+" "+r.getAssignees()).toLowerCase(Locale.ROOT).contains(term);
 }
}
