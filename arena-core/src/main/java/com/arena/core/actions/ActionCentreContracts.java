package com.arena.core.actions;

import java.time.*;import java.util.*;
/** Projection only: source services own every business transition. */
public final class ActionCentreContracts {
 private ActionCentreContracts(){}
 public record Assignee(Long staffId,String name){}
 public record History(String outcome,String actor,LocalDateTime at,String remarks){}
 @lombok.Getter @lombok.Setter
 public static class Item {
  private String id,category,title,explanation,reference,sourceType,state="PENDING",priority="REVIEW",ownership="SHARED",path;
  private Long sourceId;private LocalDateTime createdAt,deadline,updatedAt;
  private List<Assignee> assignees=List.of();private Map<String,String> params=Map.of();
  private Map<String,Object> details=new LinkedHashMap<>();private List<String> commands=new ArrayList<>();private List<History> history=new ArrayList<>();
 }
 public record Filter(String priority,String category,String ownership,String lifecycle,String search,int page,int size){
  public static Filter defaults(){return new Filter("ALL","ALL","ALL","PENDING","",0,25);}
 }
 public record SourceState(String source,String state,String message){}
 public record Feed(String scopeKey,LocalDateTime asOf,String timezone,List<String> categories,Map<String,Long> priorities,Long pendingCount,boolean complete,List<SourceState> sources,List<Item> items,long total,int page,int size){}
 public record Batch(List<Item> items,boolean truncated){public Batch(List<Item> items){this(items,false);}}
 public record Scope(String key,LocalDateTime now,String timezone,boolean operations,boolean training,boolean finance,boolean approvals,boolean membership,Long staffId){}
}
