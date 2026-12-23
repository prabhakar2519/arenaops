package com.arena.core.actions;

import static com.arena.core.actions.ActionCentreContracts.*;
import com.arena.core.exception.*;import java.util.*;import java.util.function.Supplier;
import org.springframework.stereotype.Service;import org.springframework.security.oauth2.jwt.Jwt;

/** Stateless attention projection. Never creates a second business record or resolves an obligation. */
@Service @lombok.RequiredArgsConstructor @lombok.extern.slf4j.Slf4j
public class ActionCentreService {
 private final ActionCentreSources sources;
 private record Snapshot(Scope scope,List<Item> items,List<SourceState> states,List<String> categories){}
 private void collect(String name,Supplier<Batch> supplier,List<Item> items,List<SourceState> states){try{var batch=supplier.get();items.addAll(batch.items());states.add(new SourceState(name,batch.truncated()?"TRUNCATED":"AVAILABLE",batch.truncated()?"Source limit reached. Refine in the source workspace; counts are incomplete.":"Current source conditions"));}catch(RuntimeException ex){log.warn("Action Centre source unavailable: {} ({})",name,ex.getClass().getSimpleName());states.add(new SourceState(name,"UNAVAILABLE","This source could not be refreshed. Retry before assuming there are no pending actions."));}}
 private Snapshot snapshot(Jwt jwt){var scope=sources.scope(jwt);var items=new ArrayList<Item>();var states=new ArrayList<SourceState>();var categories=new ArrayList<String>();
  if(scope.operations()){categories.add("OPERATIONS");collect("Operations",()->sources.operations(jwt),items,states);}
  if(scope.finance()){categories.add("FINANCE");collect("Finance",()->sources.finance(jwt),items,states);}
  if(scope.approvals()){categories.add("APPROVALS");collect("Approvals",()->sources.approvals(jwt),items,states);}
  if(scope.membership())categories.add("MEMBERSHIPS");
  if(scope.membership()&&scope.operations()&&scope.finance())collect("Recreational memberships",()->sources.recreationalMemberships(jwt),items,states);
  if(scope.training()){categories.add("TRAINING");categories.add("STAFF_COACHES");collect("Training",()->sources.training(jwt,scope.membership()),items,states);}
  var unique=new LinkedHashMap<String,Item>();for(var item:items){item.setPriority(ActionCentreRules.priority(item.getSourceType(),item.getDeadline(),scope.now()));unique.putIfAbsent(item.getId(),item);}return new Snapshot(scope,new ArrayList<>(unique.values()),states,categories);
 }
 public Feed list(Jwt jwt,Filter f){validate(f);var d=snapshot(jwt);var counts=new LinkedHashMap<String,Long>();for(String p:List.of("ALL","URGENT","REVIEW","UPCOMING"))counts.put(p,d.items().stream().filter(r->"PENDING".equals(r.getState())&&("ALL".equals(p)||p.equals(r.getPriority()))).count());boolean complete=d.states().stream().allMatch(s->"AVAILABLE".equals(s.state()));
  var filtered=d.items().stream().filter(r->ActionCentreRules.matches(r,f,d.scope().staffId())).sorted("HISTORY".equals(f.lifecycle())?Comparator.comparing(Item::getUpdatedAt,Comparator.nullsLast(Comparator.reverseOrder())).thenComparing(Item::getId):ActionCentreRules.order()).toList();int start=(int)Math.min(filtered.size(),(long)f.page()*f.size());var page=filtered.subList(start,Math.min(filtered.size(),start+f.size()));
  // Heavy/sensitive detail is only returned for an explicitly selected, freshly authorized action.
  page.forEach(r->{r.setDetails(Map.of());r.setHistory(List.of());});return new Feed(d.scope().key(),d.scope().now(),d.scope().timezone(),d.categories(),counts,complete?counts.get("ALL"):null,complete,d.states(),page,filtered.size(),f.page(),f.size());
 }
 public Item detail(Jwt jwt,String id){if(id==null||id.length()>255)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var scope=sources.scope(jwt);Batch batch;
  if(scope.operations()&&(id.startsWith("CHECKIN:")||id.startsWith("SESSION:")||id.startsWith("NOTICE:")||id.startsWith("RESERVATION:")||id.startsWith("UNSETTLED:")))batch=sources.operations(jwt);
  else if(scope.finance()&&(id.startsWith("BALANCE:")||id.startsWith("PROMISE:")))batch=sources.finance(jwt);
  else if(scope.approvals()&&(id.startsWith("DISCOUNT:")||id.startsWith("ADJUSTMENT:")))batch=sources.approvals(jwt);
  else if(scope.training()&&id.startsWith("TRAINING:"))batch=sources.training(jwt,scope.membership());
  else if(scope.operations()&&scope.finance()&&scope.membership()&&id.startsWith("RECREATIONAL_MEMBERSHIP:"))batch=sources.recreationalMemberships(jwt);
  else throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);
  var row=batch.items().stream().filter(r->r.getId().equals(id)).findFirst().orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));row.setPriority(ActionCentreRules.priority(row.getSourceType(),row.getDeadline(),scope.now()));return row;
 }
 private void validate(Filter f){if(f==null||!Set.of("ALL","URGENT","REVIEW","UPCOMING").contains(f.priority())||!Set.of("ALL","OPERATIONS","FINANCE","APPROVALS","TRAINING","MEMBERSHIPS","STAFF_COACHES").contains(f.category())||!Set.of("ALL","MY","SHARED").contains(f.ownership())||!Set.of("PENDING","HISTORY").contains(f.lifecycle())||f.search()!=null&&f.search().length()>120||f.page()<0||f.page()>100000||f.size()<1||f.size()>100)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}
}
