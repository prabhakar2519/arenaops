package com.arena.core.website;

import com.arena.core.exception.*;
import com.arena.core.service.*;
import com.arena.core.enums.AuditActorType;
import com.arena.core.repository.CustomerRepository;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.oauth2.jwt.Jwt;
import java.time.*;
import java.util.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import static com.arena.core.website.WebsiteContracts.*;

@Service @RequiredArgsConstructor
public class WebsiteService {
 private final WebsiteRevisionRepository revisions;
 private final WebsiteLeadRepository leads;
 private final ObjectMapper json;
 private final AdminAuthorizationService admins;
 private final AuditService audit;
 private final CustomerRepository customers;
 private final com.arena.core.repository.AppUserRepository users;
 @org.springframework.beans.factory.annotation.Value("${app.website.production-origin:}") private String productionOrigin="";
 private static final Set<String> STATES=Set.of("NEW","CONTACTED","DEMO_SCHEDULED","DEMO_COMPLETED","INTERESTED","INVITED","CONVERTED","CLOSED","LOST");
 public void admin(Jwt jwt){if(!admins.isAdmin(jwt)||jwt==null||!(jwt.getClaim("realm_access") instanceof Map<?,?> realm)||!(realm.get("roles") instanceof Collection<?> roles)||!roles.contains("ADMIN"))throw new ArenaOpsException(ErrorCode.ACCESS_DENIED);}
 private ArenaOpsException invalid(){return new ArenaOpsException(ErrorCode.INVALID_REQUEST);}
 private WebsiteRevision revision(long id){return revisions.findById(id).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));}
 private String kind(String kind){if(!Set.of("WEBSITE","CATALOGUE").contains(kind))throw invalid();return kind;}
 private JsonNode read(String s){try{return json.readTree(s);}catch(Exception e){throw invalid();}}
 private String write(Object s){try{return json.writeValueAsString(s);}catch(Exception e){throw invalid();}}
 public JsonNode published(String kind){return revisions.findFirstByKindAndStatusAndEffectiveAtLessThanEqualOrderByEffectiveAtDescIdDesc(kind(kind),"PUBLISHED",Instant.now()).map(r->read(r.getContent())).orElse(json.createObjectNode());}
 public Object publicSite(){return Map.of("content",published("WEBSITE"),"productionOrigin",productionOrigin);}
 public Object publicCatalogue(){var content=published("CATALOGUE");var plans=json.createArrayNode();for(var p:content.path("plans")){if(!p.path("available").asBoolean())continue;ObjectNode copy=((ObjectNode)p).deepCopy();copy.remove(List.of("monthly","annual","rules","taxPercent","discountPercent","limits"));plans.add(copy);}return Map.of("plans",plans,"notice",content.path("notice").asText("Pricing is confirmed with your invitation. Contact sales for current terms."));}
 public List<WebsiteRevision> history(Jwt jwt,String kind){admin(jwt);return revisions.findByKindOrderByIdDesc(kind(kind),PageRequest.of(0,100));}
 @Transactional public WebsiteRevision draft(Jwt jwt,String kind,Draft request){admin(jwt);validate(kind(kind),request.content());var r=new WebsiteRevision();r.setKind(kind);r.setContent(write(request.content()));r.setActor(admins.resolveUsername(jwt));r.setReason(request.reason());revisions.saveAndFlush(r);event(jwt,"WEBSITE_DRAFT",null,r.getId().toString(),request.reason());return r;}
 @Transactional public WebsiteRevision publish(Jwt jwt,long id,Publication request){admin(jwt);var r=revisions.locked(id).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));if(!Objects.equals(r.getVersion(),request.version())||!"DRAFT".equals(r.getStatus()))throw new ArenaOpsException(ErrorCode.CONFLICT);validate(r.getKind(),read(r.getContent()));r.setStatus("PUBLISHED");r.setEffectiveAt(request.effectiveAt()==null?Instant.now():request.effectiveAt());r.setReason(request.reason());r.setActor(admins.resolveUsername(jwt));event(jwt,"WEBSITE_PUBLISH",null,id+" @ "+r.getEffectiveAt(),request.reason());return revisions.saveAndFlush(r);}
 @Transactional public WebsiteRevision rollback(Jwt jwt,long id,String reason){admin(jwt);if(reason==null||reason.isBlank()||reason.length()>500)throw invalid();var old=revision(id);if(!"PUBLISHED".equals(old.getStatus()))throw invalid();validate(old.getKind(),read(old.getContent()));var r=new WebsiteRevision();r.setKind(old.getKind());r.setContent(old.getContent());r.setActor(admins.resolveUsername(jwt));r.setStatus("PUBLISHED");r.setEffectiveAt(Instant.now());r.setReason("Restore #"+id+": "+reason);revisions.saveAndFlush(r);event(jwt,"WEBSITE_ROLLBACK",id+"",r.getId()+"",reason);return r;}
 private void event(Jwt jwt,String type,String before,String after,String reason){audit.record(type,null,AuditActorType.ADMIN,admins.resolveUsername(jwt),before,after,reason,null);}

 /** Plain text only. No administrator-supplied HTML, scripts, CSS or arbitrary embeds. */
 void validate(String kind,JsonNode node){
  if(!node.isObject()||write(node).length()>60000)throw invalid();safeTree(node);
  if("WEBSITE".equals(kind)){
   for(String key:List.of("productName","tagline","company","description","heroTitle","heroDescription"))if(node.path(key).asText().isBlank()||node.path(key).asText().length()>600)throw invalid();
   for(String key:List.of("logo","favicon","heroImage","snookerImage","badmintonImage","academyImage","businessImage"))asset(node.path(key).asText());
   String analytics=node.path("analyticsId").asText();if(!analytics.isBlank()&&!analytics.matches("G-[A-Z0-9]+"))throw invalid();
   String phone=node.path("whatsapp").asText();if(!phone.isBlank()&&!phone.matches("[1-9][0-9]{7,14}"))throw invalid();
   for(String key:List.of("email"))if(!node.path(key).asText().isBlank()&&!node.path(key).asText().matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))throw invalid();
   for(var s:node.path("socials"))url(s.path("url").asText());
   if(node.path("faqs").size()>30)throw invalid();for(var f:node.path("faqs"))if(f.path("question").asText().isBlank()||f.path("answer").asText().isBlank())throw invalid();
   // Legal content requires an explicit approval flag; never publish generated legal text as approved.
   for(String legal:List.of("privacy","terms"))if(node.path(legal+"Approved").asBoolean()&&node.path(legal).asText().length()<100)throw invalid();
  }else{
   if(!node.path("plans").isArray()||node.path("plans").size()>2)throw invalid();var ids=new HashSet<String>();
   for(var p:node.path("plans")){
    String id=p.path("id").asText();if(!Set.of("STANDARD","PRO").contains(id)||!ids.add(id)||p.path("name").asText().isBlank())throw invalid();
    if(id.equals("PRO")&&!p.path("comingSoon").asBoolean())throw invalid();
    for(String f:List.of("monthly","annual"))if(p.hasNonNull(f))money(p.path(f));
    for(String f:List.of("discountPercent","taxPercent"))if(p.has(f)&&(p.path(f).decimalValue().signum()<0||p.path(f).decimalValue().compareTo(BigDecimal.valueOf(100))>0))throw invalid();
    if(!p.path("currency").asText("INR").matches("[A-Z]{3}"))throw invalid();
    if(p.path("trialDays").asInt()<0||p.path("trialDays").asInt()>365)throw invalid();
    for(var rule:p.path("rules")){if(!Set.of("FACILITY","SPORT","BUSINESS").contains(rule.path("dimension").asText()))throw invalid();money(rule.path("amount"));if(rule.path("included").asInt()<0)throw invalid();if(rule.path("dimension").asText().equals("BUSINESS")&&!Set.of("ACADEMY","MIXED","RECREATIONAL").contains(rule.path("value").asText()))throw invalid();}
   }
  }
 }
 private void money(JsonNode n){if(!n.isNumber()||n.decimalValue().signum()<0||n.decimalValue().compareTo(new BigDecimal("100000000"))>0||n.decimalValue().scale()>2)throw invalid();}
 private void safeTree(JsonNode n){if(n.isTextual()){String s=n.asText();if(s.length()>12000||s.contains("<")||s.contains(">")||s.toLowerCase(Locale.ROOT).contains("javascript:"))throw invalid();}else n.forEach(this::safeTree);}
 private void asset(String s){if(s.isBlank())return;if(s.startsWith("/")&&!s.startsWith("//")&&!s.contains("..")&&!s.contains("\\"))return;url(s);}
 private void url(String s){try{var uri=java.net.URI.create(s);if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null)throw invalid();}catch(Exception e){throw invalid();}}
 public Object quote(QuoteRequest q){
  var catalogue=published("CATALOGUE");JsonNode plan=null;for(var p:catalogue.path("plans"))if(p.path("id").asText().equals(q.plan())&&p.path("available").asBoolean())plan=p;
  if(plan==null||plan.path("comingSoon").asBoolean())throw invalid();String period="ANNUAL".equals(q.period())?"annual":"monthly";
  if(!plan.hasNonNull(period))return Map.of("contactSales",true,"plan",q.plan());
  BigDecimal base=plan.path(period).decimalValue(),subtotal=base;
  for(var r:plan.path("rules")){int units=switch(r.path("dimension").asText()){case "FACILITY"->Math.max(0,q.facilities()-r.path("included").asInt());case "SPORT"->Math.max(0,q.sports()-r.path("included").asInt());default->r.path("value").asText().equals(q.businessModel())?1:0;};subtotal=subtotal.add(r.path("amount").decimalValue().multiply(BigDecimal.valueOf(units)));}
  var discount=subtotal.multiply(plan.path("discountPercent").decimalValue()).divide(BigDecimal.valueOf(100),2,RoundingMode.HALF_UP);var net=subtotal.subtract(discount);var tax=net.multiply(plan.path("taxPercent").decimalValue()).divide(BigDecimal.valueOf(100),2,RoundingMode.HALF_UP);
  return Map.of("contactSales",false,"plan",q.plan(),"period",q.period()==null?"MONTHLY":q.period(),"currency",plan.path("currency").asText("INR"),"base",base,"subtotal",subtotal,"discount",discount,"tax",tax,"total",net.add(tax),"trialDays",plan.path("trialDays").asInt());
 }
 @Transactional public Object submit(LeadRequest r){
  if(r.website()!=null&&!r.website().isBlank())return Map.of("received",true); // Honeypot is deliberately indistinguishable.
  safeTree(read(write(r)));
  String fingerprint=hash(r.email().trim().toLowerCase(Locale.ROOT)+"|"+r.business().trim().toLowerCase(Locale.ROOT)+"|"+r.enquiry()+"|"+LocalDate.now(ZoneOffset.UTC));
  // Database advisory lock serializes simultaneous submissions of the same daily identity.
  lockFingerprint(fingerprint);
  if(leads.findByFingerprint(fingerprint).isPresent())return Map.of("received",true);
  var l=new WebsiteLead();l.setFingerprint(fingerprint);l.setDetails(write(r));leads.save(l);return Map.of("received",true);
 }
 @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager em;
 private void lockFingerprint(String h){em.createNativeQuery("select pg_advisory_xact_lock(:key)").setParameter("key",Long.parseUnsignedLong(h.substring(0,16),16)).getSingleResult();}
 private String hash(String s){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
 public org.springframework.data.domain.Page<WebsiteLead> leads(Jwt jwt,int page,String search,String status){admin(jwt);if(page<0||search.length()>200||(!status.isEmpty()&&!STATES.contains(status)))throw invalid();return leads.search(search,status,PageRequest.of(page,50));}
 @Transactional public WebsiteLead updateLead(Jwt jwt,long id,LeadUpdate r){admin(jwt);if(!STATES.contains(r.status()))throw invalid();var l=leads.locked(id).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));if(!Objects.equals(l.getVersion(),r.version()))throw new ArenaOpsException(ErrorCode.CONFLICT);
  if(Set.of("INVITED","CONVERTED").contains(r.status())){if(r.customerId()==null)throw invalid();var c=customers.findById(r.customerId()).orElseThrow(this::invalid);String email=read(l.getDetails()).path("email").asText();if(!email.equalsIgnoreCase(c.getOwnerEmail())&&!email.equalsIgnoreCase(c.getPrimaryContactEmail()))throw invalid();if(r.status().equals("CONVERTED")&&users.findByCustomerIdAndIsActiveTrue(c.getId()).stream().noneMatch(u->"OWNER".equals(u.getRole())))throw invalid();l.setCustomerId(c.getId());}
  var notes=(ArrayNode)read(l.getNotes());if(r.note()!=null&&!r.note().isBlank()){notes.addObject().put("at",Instant.now().toString()).put("actor",admins.resolveUsername(jwt)).put("text",r.note());if(notes.size()>200)throw invalid();l.setNotes(write(notes));}
  String previous=l.getStatus();l.setStatus(r.status());l.setFollowUpAt(r.followUpAt());event(jwt,"WEBSITE_LEAD_UPDATE",previous,r.status(),"Lead #"+id);return leads.saveAndFlush(l);
 }
 /** Explicit administrator retention action; financial/customer records are never removed. */
 @Transactional public Object retain(Jwt jwt,int days){admin(jwt);if(days<30||days>3650)throw invalid();var expired=leads.findByCreatedAtBeforeAndStatusIn(Instant.now().minus(Duration.ofDays(days)),List.of("CLOSED","LOST"));leads.deleteAll(expired);event(jwt,"WEBSITE_LEAD_RETENTION",null,""+expired.size(),"Closed/lost older than "+days+" days");return Map.of("deleted",expired.size());}
}
