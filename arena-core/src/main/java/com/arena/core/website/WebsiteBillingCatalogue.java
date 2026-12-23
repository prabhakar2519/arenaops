package com.arena.core.website;
import com.arena.core.billing.BillingTypes.*;import com.arena.core.entity.CustomerEntity;import com.arena.core.training.*;import com.arena.core.exception.*;
import java.util.*;import java.math.BigDecimal;import org.springframework.stereotype.Component;import lombok.RequiredArgsConstructor;
/** Adapter for the existing subscription checkout. No subscription or order mutation here. */
@Component @RequiredArgsConstructor
public class WebsiteBillingCatalogue {
 private final WebsiteService website;private final AcademySportRepository sports;private final AcademyPlayAreaRepository facilities;
 public boolean configured(){return website.published("CATALOGUE").path("plans").size()>0;}
 public Plan price(String id,Cycle cycle,CustomerEntity customer){
  if(customer==null)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  var registered=sports.findByAcademyIdOrderByName(customer.getId()).stream().filter(AcademySport::isActive).toList();boolean training=registered.stream().anyMatch(AcademySport::isTraining),recreation=registered.stream().anyMatch(AcademySport::isSessions);
  String model=training?(recreation?"MIXED":"ACADEMY"):"RECREATIONAL";
  var result=(Map<?,?>)website.quote(new WebsiteContracts.QuoteRequest(id,cycle.name(),model,Math.max(1,registered.size()),Math.toIntExact(facilities.findByAcademyIdOrderByName(customer.getId()).stream().filter(AcademyPlayArea::isActive).count())));
  if(Boolean.TRUE.equals(result.get("contactSales")))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  var config=website.published("CATALOGUE");String name="Standard";for(var p:config.path("plans"))if(p.path("id").asText().equals(id))name=p.path("name").asText();
  BigDecimal net=((BigDecimal)result.get("subtotal")).subtract((BigDecimal)result.get("discount"));return new Plan(id,name,cycle,net,(BigDecimal)result.get("tax"),(BigDecimal)result.get("total"),(String)result.get("currency"));
 }
}
