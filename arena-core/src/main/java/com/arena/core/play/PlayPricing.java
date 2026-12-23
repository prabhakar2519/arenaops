package com.arena.core.play;
import static com.arena.core.play.PlayContracts.*;
import java.time.*;
import java.math.*;
import java.util.*;
/** Pure shared pricing calculations. Rule snapshots, rather than mutable configuration, price play. */
public final class PlayPricing {
 private PlayPricing(){}
 public static Price price(Snapshot snapshot,LocalDateTime from,LocalDateTime to){
  if(from==null||to==null||!to.isAfter(from))return new Price(BigDecimal.ZERO.setScale(2),List.of());
  if(Duration.between(from,to).toDays()>366)throw new IllegalArgumentException("Pricing window exceeds a year");
  var result=new ArrayList<Segment>();BigDecimal total=BigDecimal.ZERO;var cursor=from;
  while(cursor.isBefore(to)){
   var next=cursor.toLocalDate().plusDays(1).atStartOfDay();if(to.isBefore(next))next=to;
   Rate chosen=null;
   for(var r:snapshot.rules()){
    if(!r.weekdays().contains(cursor.getDayOfWeek().getValue()))continue;
    var a=cursor.toLocalDate().atTime(r.startsAt());var b=cursor.toLocalDate().atTime(r.endsAt());
    if(a.isAfter(cursor)&&a.isBefore(next))next=a;
    if(b.isAfter(cursor)&&b.isBefore(next))next=b;
    if(!cursor.isBefore(a)&&cursor.isBefore(b)&&(chosen==null||r.facilityId()!=null))chosen=r;
   }
   var rate=chosen==null?snapshot.defaultRate():chosen.hourlyRate();
   var span=Duration.between(cursor,next);var elapsed=BigDecimal.valueOf(span.getSeconds()).add(BigDecimal.valueOf(span.getNano(),9));
   var amount=rate.multiply(elapsed).divide(BigDecimal.valueOf(3600),12,RoundingMode.HALF_UP);
   result.add(new Segment(cursor,next,rate,amount.setScale(2,RoundingMode.HALF_UP)));total=total.add(amount);cursor=next;
  }
  return new Price(total.setScale(2,RoundingMode.HALF_UP),List.copyOf(result));
 }
 public static Billing fixed(Snapshot snapshot,BigDecimal agreed,LocalDateTime end,LocalDateTime actual,int grace,String mode,int block){
  long seconds=Math.max(0,Duration.between(end.plusMinutes(grace),actual).getSeconds());
  long minutes=(seconds+59)/60;
  BigDecimal overtime=BigDecimal.ZERO;
  if(seconds>0&&"PER_MINUTE".equals(mode))overtime=price(snapshot,end.plusMinutes(grace),end.plusMinutes(grace+minutes)).amount();
  if(seconds>0&&"BLOCK".equals(mode)){long billed=((minutes+block-1)/block)*block;overtime=price(snapshot,end.plusMinutes(grace),end.plusMinutes(grace+billed)).amount();}
  return new Billing(agreed,overtime,agreed.add(overtime).setScale(2,RoundingMode.HALF_UP),grace,minutes);
 }
}
