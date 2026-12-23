package com.arena.core.demo;

import com.arena.core.ArenaCoreApplication;
import com.arena.core.training.*;
import com.arena.core.students.*;
import com.arena.core.play.*;
import com.arena.core.sessions.*;
import com.arena.core.billing.*;
import com.arena.core.finance.*;
import com.arena.core.entity.*;
import com.arena.core.service.*;
import com.arena.core.enums.AuditActorType;
import jakarta.persistence.*;
import java.time.*;
import java.math.*;
import java.util.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.function.Supplier;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.*;
import org.springframework.test.context.*;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.util.AopTestUtils;
import org.springframework.transaction.*;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.security.oauth2.jwt.*;
import org.mockito.MockedStatic;
import static org.mockito.Mockito.*;

/** Developer command, never an application component or a startup seed. See scripts/demo-data.py. */
@EnabledIfEnvironmentVariable(named="ARENA_DEMO_RUN",matches="LOCAL_ONLY")
@ActiveProfiles("demo-seed")
@SpringBootTest(classes=ArenaCoreApplication.class,properties={"management.health.mail.enabled=false","logging.level.org.springframework=WARN","logging.level.com.arena=WARN","spring.liquibase.enabled=false","spring.jpa.hibernate.ddl-auto=validate","app.email.enabled=false","spring.mail.host=127.0.0.1","spring.mail.port=1","logging.level.root=WARN","logging.level.org.hibernate.SQL=OFF","spring.jpa.show-sql=false"})
class AcademyDemoPopulationTest {
 @DynamicPropertySource static void properties(DynamicPropertyRegistry r){
  r.add("spring.datasource.url",()->"jdbc:postgresql://127.0.0.1:5432/"+env("DATABASE"));r.add("spring.datasource.username",()->env("DB_USERNAME"));r.add("spring.datasource.password",()->env("DB_PASSWORD"));r.add("ARENA_DB_SCHEMA",()->env("DB_SCHEMA"));r.add("spring.jpa.properties.hibernate.default_schema",()->env("DB_SCHEMA"));
  r.add("KC_BFF_CLIENT_SECRET",()->"offline-demo-no-external-access");r.add("KC_BASE_URL",()->"http://127.0.0.1:1");r.add("KC_AUTH_URL",()->"http://127.0.0.1:1");r.add("PUBLIC_CLUB_HOST_KEY",()->"offline-demo-local-only-not-a-real-secret-32");r.add("ARENA_ENV",()->"dev");
 }
 static String env(String key){var v=System.getenv("ARENA_DEMO_"+key);if(v==null||v.isBlank())throw new IllegalStateException("Explicit local demo option missing: "+key);return v;}
 @Autowired EntityManager em;@Autowired PlatformTransactionManager manager;
 @SpyBean AcademyAuthorization auth;
 @MockBean org.springframework.scheduling.TaskScheduler scheduler;
 @MockBean org.springframework.mail.javamail.JavaMailSender mail;
 @MockBean KeycloakService identities;
 @MockBean AcademySetupService onboardingMetadata; // Preserve existing setup flags; creation rules remain in the real services.
 @MockBean JwtDecoder decoder;
 @Autowired TrainingService training;@Autowired TrainingAcademyService academy;@Autowired AcademyStudentService students;@Autowired TrainingOperationsService operations;@Autowired AttendanceService attendance;@Autowired PlayOperations play;@Autowired RunningSessionService running;@Autowired FinanceCollections collections;@Autowired FinanceBilling documents;@Autowired FinanceService finance;@Autowired FinanceCash cash;@Autowired FinanceControls controls;@Autowired FinanceReconcile reconciliation;@Autowired AuditService audit;
 @Autowired com.arena.core.publicclub.ClubCustomerService club;
 @Autowired TrainingAllocations trainingAllocations;
 @Autowired TrainingMembershipDirectory membershipDirectory;@Autowired FinanceCredits credits;@Autowired FacilityOperations facilityOperations;@Autowired FinanceReports financeReports;@Autowired TrainingMembershipBilling membershipBilling;@Autowired com.arena.core.dashboard.OwnerDashboardService ownerDashboard;
 @Autowired com.fasterxml.jackson.databind.ObjectMapper json;
 @Autowired com.arena.core.intelligence.TrainingCommandService intelligence;
 Long tenant;String prefix,run;Jwt jwt;ZoneId zone;LocalDate today,first,last;long seed;int volume;LocalDateTime replayAt;List<TrainingBatch> batches=new ArrayList<>();List<TrainingPlan> plans=new ArrayList<>();List<Long> pupils=new ArrayList<>();Map<Long,Integer> pupilIndex=new HashMap<>();List<Long> recreation=new ArrayList<>();List<String> gaps=new ArrayList<>();Map<String,Object> report=new LinkedHashMap<>();
 UUID key(String part){return UUID.nameUUIDFromBytes((tenant+":"+run+":"+part).getBytes(StandardCharsets.UTF_8));}
 void at(LocalDateTime value){var actual=LocalDateTime.ofInstant(Clock.systemUTC().instant(),zone);replayAt=value.isAfter(actual)?actual:value;Object target=AopTestUtils.getUltimateTargetObject(attendance);ReflectionTestUtils.setField(target,"clock",Clock.fixed(replayAt.atZone(zone).toInstant(),zone));}
 <T>T replay(LocalDateTime value,Supplier<T> work){at(value);return work.get();}
 @Test void execute() throws Exception {
  tenant=Long.valueOf(env("ACADEMY_ID"));run=env("RUN_ID");seed=Long.parseLong(env("SEED"));volume=Integer.parseInt(env("STUDENTS"));prefix="DEMO-"+run+"-";
  if(!env("DATABASE").matches("arena_dev|arena_demo_rehearsal_[a-z0-9_]+")||!env("DB_SCHEMA").equals("arena_dev"))throw new IllegalStateException("Local database guard failed");
  var tx=new TransactionTemplate(manager);tx.setTimeout(1800);tx.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
  tx.executeWithoutResult(status->{
   em.createNativeQuery("select pg_advisory_xact_lock(491530, :tenant)").setParameter("tenant",tenant.intValue()).getSingleResult();
   var owner=em.createQuery("from AppUserEntity where username=:u",AppUserEntity.class).setParameter("u",env("OWNER")).getSingleResult();
   if(!tenant.equals(owner.getCustomerId())||!"OWNER".equals(owner.getRole())||!Boolean.TRUE.equals(owner.getIsActive())||owner.getKeycloakSubject()==null)throw new IllegalStateException("Explicit tenant / mapped active owner mismatch");
   var customer=em.find(CustomerEntity.class,tenant,LockModeType.PESSIMISTIC_WRITE);zone=ZoneId.of(customer.getTrainingTimezone());today=LocalDate.now(zone);first=today.minusDays(Integer.parseInt(env("HISTORY_DAYS")));last=today.plusDays(Integer.parseInt(env("FUTURE_DAYS")));
   jwt=Jwt.withTokenValue("local-demo-command-never-a-browser-token").header("alg","none").subject(owner.getKeycloakSubject()).claim("preferred_username",owner.getUsername()).claim("realm_access",Map.of("roles",List.of("OWNER"))).build();
   report.put("academyId",tenant);report.put("owner",owner.getUsername());report.put("academyName",customer.getOrganizationName());report.put("database",env("DATABASE"));report.put("timezone",zone.getId());report.put("runId",run);report.put("seed",seed);report.put("from",first);report.put("through",last);report.put("mode",env("MODE"));
   report.put("configuration",configuration());
   var completed=em.createQuery("from AuditEventEntity where customerId=:a and eventType='DEMO_POPULATION_COMMITTED' and metadata=:r",AuditEventEntity.class).setParameter("a",tenant).setParameter("r",run).getResultList();
   if(!completed.isEmpty()){if(!completed.get(0).getNewState().startsWith("seed="+seed+";students="+volume+";"))throw new IllegalStateException("Run ID already committed with different seed or volume");report.put("idempotentReplay",true);var stored=completed.get(0).getNewState();for(String part:stored.split(";")){if(part.startsWith("from="))first=LocalDate.parse(part.substring(5));if(part.startsWith("through="))last=LocalDate.parse(part.substring(8));}report.put("from",first);report.put("through",last);report.put("existingManifest",stored);report.put("counts",counts());validate();return;}
   if(!"apply".equals(env("MODE"))){report.put("plannedAdditionalStudents",volume);report.put("plannedAdditionalBatches",Math.max(0,12-count("TrainingBatch")));report.put("counts",counts());report.put("dryRun",true);return;}
   if(!Files.isRegularFile(Path.of(env("BACKUP"))))throw new IllegalStateException("Pre-population backup required");
   var protectedRows=protectedFingerprint();var originalIds=entityIds();
   var actor=auth.owner(jwt); // Real tenant, role, identity and current entitlement checks, under the academy write lock.
   // Keep this already-authorized actor stable during historical replay; do not retroactively change SaaS entitlement.
   doReturn(actor).when(auth).actor(jwt);
   var before=counts();
   replayAt=first.atTime(5,0);
   var replayZones=new HashSet<ZoneId>(List.of(zone,ZoneId.systemDefault(),ZoneOffset.UTC));
   try(var dates=mockStatic(LocalDate.class,withSettings().mockMaker(org.mockito.MockMakers.INLINE).stubOnly().defaultAnswer(CALLS_REAL_METHODS));var times=mockStatic(LocalDateTime.class,withSettings().mockMaker(org.mockito.MockMakers.INLINE).stubOnly().defaultAnswer(CALLS_REAL_METHODS));var instants=mockStatic(Instant.class,withSettings().mockMaker(org.mockito.MockMakers.INLINE).stubOnly().defaultAnswer(CALLS_REAL_METHODS))){
    dates.when(LocalDate::now).thenAnswer(i->replayAt.toLocalDate());for(var z:replayZones)dates.when(()->LocalDate.now(z)).thenAnswer(i->replayAt.atZone(zone).withZoneSameInstant(z).toLocalDate());
    times.when(LocalDateTime::now).thenAnswer(i->replayAt);for(var z:replayZones)times.when(()->LocalDateTime.now(z)).thenAnswer(i->replayAt.atZone(zone).withZoneSameInstant(z).toLocalDateTime());instants.when(Instant::now).thenAnswer(i->replayAt.atZone(zone).toInstant());
    System.out.println("DEMO PHASE people/batches");generatePeopleAndBatches();System.out.println("DEMO PHASE memberships");generateMemberships();System.out.println("DEMO PHASE training");generateTraining();System.out.println("DEMO PHASE recreation");generateRecreation();System.out.println("DEMO PHASE finance");generateFinanceExtras();at(today.atTime(12,0));
   }
   em.flush();verifyIntelligenceLifecycle();em.flush();validate();if(!protectedRows.equals(protectedFingerprint()))throw new IllegalStateException("Existing / other tenant records changed; rolling back entire run");
   verifyNoInteractions(mail,identities);report.put("before",before);var after=counts();report.put("counts",after);var generated=new LinkedHashMap<String,Long>();after.forEach((k,v)->generated.put(k,v-before.getOrDefault(k,0L)));report.put("generated",generated);report.put("gaps",gaps);report.put("protectedExistingRows",protectedRows);var newIds=entityIds();newIds.forEach((table,ids)->ids.removeAll(originalIds.getOrDefault(table,List.of())));report.put("generatedIds",newIds);report.put("outboundDelivery","No mail or identity calls; all schedulers disabled; no real contact numbers or delivery queue created");
   audit.record("DEMO_POPULATION_COMMITTED",tenant,AuditActorType.CUSTOMER,owner.getUsername(),null,"seed="+seed+";students="+volume+";from="+first+";through="+last,"Explicit local developer demo population",run);em.flush();
  });
  if("verify".equals(env("MODE")))validateApiProjections();
  Files.writeString(Path.of(env("OUTPUT"),env("DATABASE")+"-"+env("MODE")+"-summary.json"),json.writerWithDefaultPrettyPrinter().writeValueAsString(report));
  if("verify".equals(env("MODE"))&&((Map<?,?>)report.get("apiProjectionChecks")).values().stream().anyMatch(v->"FAIL".equals(((Map<?,?>)v).get("status"))))throw new AssertionError("API projection failures recorded in the verification summary");
 }
 Map<String,Object> configuration(){var result=new LinkedHashMap<String,Object>();result.put("sports",em.createQuery("select id,name,training,sessions from AcademySport where academyId=:a and active=true",Object[].class).setParameter("a",tenant).getResultList());result.put("facilities",em.createQuery("select id,name,sportId,hourlyRate,surfaceType from AcademyPlayArea where academyId=:a and active=true",Object[].class).setParameter("a",tenant).getResultList());return result;}
 long count(String entity){return em.createQuery("select count(x) from "+entity+" x where x.academyId=:a",Long.class).setParameter("a",tenant).getSingleResult();}
 Map<String,Long> counts(){var result=new LinkedHashMap<String,Long>();for(var e:List.of("AcademyStudent","ClubCustomer","AcademyStaff","TrainingBatch","TrainingPlan","AcademyEnrollment","TrainingSession","AcademyAttendance","PlayMembership","AcademyRunningSession","AcademyFeeCharge","AcademyPayment","AcademyPaymentAllocation","FinanceDocument","FinanceCashClosing","FinanceReconciliation","IntelligenceAction","TrainingSessionCredit","FinanceCreditEntry","PlayCreditEntry","TrainingWaitlist","ClubCustomerVisit"))result.put(e,count(e));return result;}
 String protectedFingerprint(){
  if(protectedData.isEmpty()){
   for(Object table:em.createNativeQuery("select table_name from information_schema.columns where table_schema='arena_dev' and column_name='academy_id'").getResultList()){String name=table.toString();if(!name.matches("[a-z0-9_]+"))throw new IllegalStateException("Unsafe table");foreignCounts.put(name,((Number)em.createNativeQuery("select count(*) from arena_dev."+name+" where academy_id<>:a").setParameter("a",tenant).getSingleResult()).longValue());}
   for(Object name:em.createNativeQuery("select table_name from information_schema.tables where table_schema=:s and table_type='BASE TABLE' order by table_name").setParameter("s",env("DB_SCHEMA")).getResultList()){
    String table=name.toString();if(!table.matches("[a-z0-9_]+"))throw new IllegalStateException("Unsafe schema identifier");
    String where=Set.of("intelligence_action","operational_notice").contains(table)?" where academy_id<>"+tenant:"";
    var rows=em.createNativeQuery("select to_jsonb(t)::text from arena_dev."+table+" t"+where).getResultList();var bag=new HashMap<String,Long>();for(Object row:rows)bag.merge(row.toString(),1L,Long::sum);protectedData.put(table,bag);
   }
  }else for(var entry:protectedData.entrySet()){
   String where=Set.of("intelligence_action","operational_notice").contains(entry.getKey())?" where academy_id<>"+tenant:"";
   var rows=em.createNativeQuery("select to_jsonb(t)::text from arena_dev."+entry.getKey()+" t"+where).getResultList();var current=new HashMap<String,Long>();for(Object row:rows)current.merge(row.toString(),1L,Long::sum);
   for(var original:entry.getValue().entrySet())if(current.getOrDefault(original.getKey(),0L)<original.getValue())throw new IllegalStateException("Protected existing record modified in "+entry.getKey());
  }
  for(var entry:foreignCounts.entrySet())if(((Number)em.createNativeQuery("select count(*) from arena_dev."+entry.getKey()+" where academy_id<>:a").setParameter("a",tenant).getSingleResult()).longValue()!=entry.getValue())throw new IllegalStateException("Other tenant row count changed in "+entry.getKey());
  return "All "+protectedData.size()+" original table row multisets preserved";
 }
 Map<String,Long> foreignCounts=new LinkedHashMap<>();
 Map<String,Map<String,Long>> protectedData=new LinkedHashMap<>();
 List<AcademyPlayArea> courts;List<AcademySport> enabled;List<AcademyStaff> coaches=new ArrayList<>();int[] occupancy={4,8,10,12,14,14};int[] capacities={16,12,12,14,14,14};
 void generatePeopleAndBatches(){
  enabled=em.createQuery("from AcademySport where academyId=:a and active=true and training=true order by id",AcademySport.class).setParameter("a",tenant).getResultList();
  courts=em.createQuery("from AcademyPlayArea where academyId=:a and active=true order by id",AcademyPlayArea.class).setParameter("a",tenant).getResultList();
  if(enabled.size()<5||courts.isEmpty()||count("TrainingBatch")>6)throw new IllegalStateException("This plan needs review: fewer than five enabled training sports/courts, or more than six existing batches");
  var sportIds=new HashSet<Long>();enabled.forEach(s->sportIds.add(s.getId()));at(first.minusDays(5).atTime(8,0));
  for(int i=0;i<5;i++){var s=training.addStaff(jwt,new TrainingRequests.Staff(null,"Demo Coach "+List.of("Arun","Meera","Dev","Tara","Kiran").get(i),"coach"+i+"@"+run+".invalid",null,"COACH","COACH"));academy.coach(jwt,s.getId(),new TrainingAcademyContracts.Coach(null,3+i,"Demonstration coaching qualification",prefix+" fictional coaching profile",sportIds,true));coaches.add(s);}
  for(int i=0;i<3;i++)training.addStaff(jwt,new TrainingRequests.Staff(null,"Demo Operations "+(i+1),"operations"+i+"@"+run+".invalid",null,"STAFF",i==0?"RECEPTIONIST":"GENERAL_STAFF"));
  for(int i=0;i<6;i++){
   var sport=enabled.get(i<2?0:i-1);var start=List.of(LocalTime.of(6,0),LocalTime.of(7,30),LocalTime.of(8,0),LocalTime.of(17,0),LocalTime.of(18,30),LocalTime.of(20,0)).get(i);var coach=coaches.get(i%coaches.size());var coachIds=i==0?Set.of(coach.getId(),coaches.get(2).getId()):Set.of(coach.getId());var facilityIds=i<2?Set.of(courts.stream().filter(f->f.getSportId().equals(sport.getId())).toList().get(i).getId()):Set.<Long>of();
   var days=i<2?List.of(1,3,5,6):List.of(1,3,5);var schedules=days.stream().map(d->new TrainingRequests.Weekly(d,start,start.plusHours(1),first,last,coachIds,facilityIds)).toList();
   var request=new TrainingRequests.Batch(null,sport.getId(),"Demo "+sport.getName()+" "+List.of("Dawn","Juniors","Foundation","Evening","Squad","Weekend").get(i),"DEMO_"+run.replace('-','_').toUpperCase(Locale.ROOT)+"_"+i,i%2==0?"Beginner":"Intermediate",capacities[i],first,last,"ACTIVE",prefix+" synthetic training cohort",capacities[i]);
   batches.add(training.createConfigured(jwt,new TrainingWorkspaceContracts.Create(request,schedules,coachIds,coach.getId(),facilityIds)));
  }
  var existing=em.createQuery("from TrainingPlan where academyId=:a and active=true order by id",TrainingPlan.class).setParameter("a",tenant).getResultList();
  plans.add(existing.stream().filter(p->p.getSportId().equals(enabled.get(0).getId())&&p.getSessionMinutes()!=null&&p.getSessionMinutes()==60).findFirst().orElseThrow(()->new IllegalStateException("Compatible existing badminton plan required")));
  for(int i=1;i<5;i++){boolean session=i==3;var sport=enabled.get(i);var kind=session?"SESSION":"DURATION";var duration=i==1?3:1;var validity=i==4?60:session?90:30;
   plans.add(academy.savePlan(jwt,null,new TrainingAcademyContracts.Plan(null,sport.getId(),"Demo "+sport.getName()+" "+(session?"12 Sessions":i==1?"Quarterly":i==4?"60 Days":"Calendar Month"),BigDecimal.valueOf(1800+400*i),validity,7,60,prefix+" synthetic plan",true,kind,i==4||session?null:duration,session?12:null,i==2?"CALENDAR":"ROLLING","SPORT",null,Set.of(),new BigDecimal("200"),new BigDecimal("100"),"CONFIRMED_PARTICIPATION",i==4||session?"DAYS":"MONTHS")));
  }
  String[] names={"Aarav","Nila","Vihaan","Isha","Kabir","Anaya","Rohan","Tara","Arjun","Diya","Neel","Mira"};int enrolled=Arrays.stream(occupancy).sum();
  for(int i=0;i<volume;i++){int cohort=cohort(i);var sport=batches.get(cohort).getSportId();at((i<enrolled?first.minusDays(3):today.minusDays(i%10)).atTime(9,0));var registered=new ArrayList<Long>();registered.add(sport);if(i%17==0)registered.add(enabled.stream().map(AcademySport::getId).filter(id->!id.equals(sport)).findFirst().orElseThrow());
   var s=students.create(jwt,new StudentContracts.Request(names[i%names.length],"Demo"+String.format("%02d",i+1),today.minusYears(7+i%24).minusDays(i*3L),i%2==0?"FEMALE":"MALE","student"+i+"@"+run+".invalid",null,"Demo Guardian "+(i/2+1),null,"family"+(i/2)+"@"+run+".invalid","Fictional demonstration address",null,prefix+" student="+i+"; fictional identity",registered,"ACTIVE",null));pupils.add(s.id());pupilIndex.put(s.id(),i);
  }
  at(first.atTime(9,0));for(int i=0;i<5;i++)collections.family(jwt,new FinanceCollections.Family("Demo Sibling Family "+(i+1),List.of(),List.of(pupils.get(i*2),pupils.get(i*2+1))),key("family-"+i));
  gaps.add("Existing QR, NFC and RFID methods are disabled; no policy was changed and no such evidence was fabricated.");gaps.add("Programme, multi-sport pricing, freeze/resume and approved student leave are not supported by the current membership/attendance write contracts. Multi-sport registrations and linked sibling accounts are included.");gaps.add("Cricket, Football, Swimming and Tennis have no configured facilities; their training uses the supported facility-optional workflow, and no new courts or sports were invented.");
 }
 int cohort(int index){int edge=0;for(int i=0;i<occupancy.length;i++){edge+=occupancy[i];if(index<edge)return i;}return index%6;}
 TrainingPlan planFor(TrainingBatch b){return plans.stream().filter(p->p.getSportId().equals(b.getSportId())).findFirst().orElseThrow();}
 void generateMemberships(){
  for(int i=0;i<pupils.size();i++){
   em.flush();em.clear();var b=batches.get(cohort(i));var p=planFor(b);boolean recent=i>=62;LocalDate start=recent?today.minusDays(i%10):first.plusDays(i%7);PlayMembership previous=null;int cycle=0;
   while(!start.isAfter(today)&&cycle<5){at(start.atTime(9,15));var req=new TrainingAcademyContracts.Assignment(pupils.get(i),p.getId(),start,p.getVersion(),previous==null?null:previous.getId());var view=previous==null?academy.assign(jwt,req,key("membership-"+i+"-"+cycle).toString()):academy.renew(jwt,req,key("membership-"+i+"-"+cycle).toString());var m=view.membership();
    boolean pending=recent&&i%3==0;boolean partial=recent&&i%3==1;BigDecimal amount=pending?BigDecimal.ZERO:partial?m.getPayablePrice().divide(new BigDecimal("2"),2,RoundingMode.DOWN):m.getPayablePrice();
    if(amount.signum()>0)payMembership(m,amount,i,cycle);
    previous=m;cycle++;start=m.getEndsOn().plusDays(i%19==0?5:1);
    if((i%11==0&&cycle>=1)||(i%13==0&&cycle>=2)||recent)break;
   }
   if(!recent&&i%17==0&&previous!=null&&!previous.getEndsOn().isBefore(today)){at(today.minusDays(2).atTime(10,0));var early=academy.renew(jwt,new TrainingAcademyContracts.Assignment(pupils.get(i),p.getId(),previous.getEndsOn().plusDays(1),p.getVersion(),previous.getId()),key("early-renewal-"+i).toString()).membership();if(i!=17)payMembership(early,early.getPayablePrice(),i,9);else report.put("awaitingRenewalPaymentMembershipId",early.getId());}
   if(i<62){at(first.minusDays(1).atTime(10,0));operations.enroll(jwt,new TrainingOperationsContracts.Enroll(pupils.get(i),b.getId(),first,null,null));}
  }
  at(first.plusDays(60).atTime(11,0));for(int i:List.of(3,6,9)){var enrollment=em.createQuery("from AcademyEnrollment where academyId=:a and studentId=:s and batchId=:b",AcademyEnrollment.class).setParameter("a",tenant).setParameter("s",pupils.get(i)).setParameter("b",batches.get(cohort(i)).getId()).getSingleResult();operations.endEnrollment(jwt,enrollment.getId(),new TrainingOperationsContracts.EndEnrollment(first.plusDays(60)));}
  at(today.atTime(9,0));for(int i=62;i<volume;i++)if(cohort(i)>=4)operations.waitlist(jwt,batches.get(cohort(i)).getId(),new TrainingWorkspaceContracts.Wait(pupils.get(i),prefix+" waiting for a compatible full batch"));
 }
 void payMembership(PlayMembership m,BigDecimal amount,int student,int cycle){
  var charges=em.createQuery("from AcademyFeeCharge where academyId=:a and membershipId=:m order by id",AcademyFeeCharge.class).setParameter("a",tenant).setParameter("m",m.getId()).getResultList();
  var selections=new ArrayList<FinanceCollections.Selection>();var remaining=amount;
  for(var c:charges){var take=remaining.min(c.getPayableAmount());if(take.signum()>0)selections.add(new FinanceCollections.Selection("CHARGE",c.getId(),take));remaining=remaining.subtract(take);}
  if(remaining.signum()!=0)throw new IllegalStateException("Membership invoice lines do not reconcile");
  String method=List.of("CASH","UPI","CARD","BANK_TRANSFER").get((student+cycle)%4);var tenders=new ArrayList<FinanceCollections.Tender>();
  if(student%9==0){var half=amount.divide(new BigDecimal("2"),2,RoundingMode.DOWN);tenders.add(new FinanceCollections.Tender("CASH",half,null));tenders.add(new FinanceCollections.Tender("UPI",amount.subtract(half),prefix+"split-"+student+"-"+cycle));}else tenders.add(new FinanceCollections.Tender(method,amount,method.equals("CASH")?null:prefix+"pay-"+student+"-"+cycle));
  collections.collect(jwt,new FinanceCollections.Collection(selections,tenders,null,true,prefix+" offline synthetic payment; no provider invoked"),key("payment-"+student+"-"+cycle));
 }
 void generateTraining(){
  int n=0;for(var b:batches){var schedules=em.createQuery("from BatchSchedule where batchId=:b and active=true order by dayOfWeek",BatchSchedule.class).setParameter("b",b.getId()).getResultList();
   for(LocalDate date=first;!date.isAfter(last);date=date.plusDays(1))for(var schedule:schedules){if(date.getDayOfWeek().getValue()!=schedule.getDayOfWeek())continue;
    em.flush();em.clear();at(date.isAfter(today)?today.atTime(9,0):date.atTime(schedule.getStartTime()).minusMinutes(10));
    var view=operations.resolveSession(jwt,new TrainingOperationsContracts.ResolveSession(b.getId(),date));var s=em.find(TrainingSession.class,view.id());
    if("CANCELLED".equals(s.getStatus())||date.isAfter(today)||date.atTime(s.getEndTime()).isAfter(LocalDateTime.ofInstant(Clock.systemUTC().instant(),zone)))continue;
    if(!s.getFacilityIds().isEmpty())for(var facility:new HashSet<>(s.getFacilityIds()))if(!historicallyFree(facility,date.atTime(s.getStartTime()),date.atTime(s.getEndTime()),s.getId(),b.getId())){var alternatives=courts.stream().filter(c->c.getSportId().equals(b.getSportId())&&historicallyFree(c.getId(),s.getSessionDate().atTime(s.getStartTime()),s.getSessionDate().atTime(s.getEndTime()),s.getId(),b.getId())).toList();if(alternatives.isEmpty())throw new IllegalStateException("No historical court available for "+date);operations.changeOccurrence(jwt,s.getId(),new TrainingWorkspaceContracts.Change(s.getCoachIds(),Set.of(alternatives.get(0).getId()),prefix+" historical resource allocation"));}
    n++;if(n%31==0){var substitute=coaches.get(batches.indexOf(b)==4?0:4);operations.changeOccurrence(jwt,s.getId(),new TrainingWorkspaceContracts.Change(Set.of(substitute.getId()),s.getFacilityIds(),prefix+" approved substitute coach"));}at(date.atTime(s.getEndTime()).plusMinutes(n%9==0?25:5));
    if(n%23==0){operations.retrospective(jwt,s.getId(),new TrainingWorkspaceContracts.Retrospective("CANCELLED",null,null,prefix+" approved synthetic cancellation"));continue;}
    if(n%19==0)continue;
    var actualStart=date.atTime(s.getStartTime()).plusMinutes(n%7==0?14:0);var actualEnd=date.atTime(s.getEndTime()).plusMinutes(n%11==0?18:n%13==0?-15:0);
    var recordedAfter=date.atTime(s.getEndTime()).isAfter(actualEnd)?date.atTime(s.getEndTime()):actualEnd;at(recordedAfter.plusMinutes(1));operations.retrospective(jwt,s.getId(),new TrainingWorkspaceContracts.Retrospective("COMPLETED",actualStart,actualEnd,prefix+" synthetic historical execution event"));
    var enrollments=em.createQuery("from AcademyEnrollment where academyId=:a and batchId=:b and status<>'CANCELLED' and startDate<=:d and (endDate is null or endDate>=:d)",AcademyEnrollment.class).setParameter("a",tenant).setParameter("b",b.getId()).setParameter("d",date).getResultList();var marks=new ArrayList<SmartAttendanceContracts.Mark>();
    for(var e:enrollments){int i=pupilIndex.get(e.getStudentId());long salt=Math.floorMod(Objects.hash(seed,i,date),100);boolean later=date.isAfter(first.plusDays(45));String status=i%10==0?(later&&salt<55?"ABSENT":"PRESENT"):i%10==1?(!later&&salt<35?"ABSENT":"PRESENT"):i%10==2&&date.isAfter(today.minusDays(10))?"ABSENT":salt<81?"PRESENT":salt<88?"LATE":"ABSENT";marks.add(new SmartAttendanceContracts.Mark(e.getStudentId(),status,prefix+" synthetic manual attendance"));}
    at(recordedAfter.plusMinutes(n%9==0?65:10));attendance.saveRegister(jwt,s.getId(),new SmartAttendanceContracts.Confirmation(marks),n%17!=0);
    if(n%17!=0&&n%29==0&&!marks.isEmpty()){var old=marks.get(0);attendance.saveRegister(jwt,s.getId(),new SmartAttendanceContracts.Confirmation(List.of(new SmartAttendanceContracts.Mark(old.studentId(),old.status().equals("ABSENT")?"PRESENT":"ABSENT",prefix+" authorized correction after review"))),true);}
   }
  }
  at(LocalDateTime.ofInstant(Clock.systemUTC().instant(),zone));var cancelled=em.createQuery("select s from TrainingSession s,TrainingBatch b where s.academyId=:a and b.id=s.batchId and b.name like 'Demo %' and s.status='CANCELLED' order by s.id",TrainingSession.class).setParameter("a",tenant).setMaxResults(1).getResultList();if(!cancelled.isEmpty()){var old=cancelled.get(0);var b=batches.stream().filter(x->x.getId().equals(old.getBatchId())).findFirst().orElseThrow();var facilities=b.getFacilityIds();operations.makeup(jwt,old.getId(),new TrainingWorkspaceContracts.Makeup(today.plusDays(1),LocalTime.of(13,0),LocalTime.of(14,0),new TrainingWorkspaceContracts.Change(b.getCoachIds(),facilities,prefix+" approved future makeup for cancelled occurrence")));}
  report.put("historicalTrainingOccurrencesProcessed",n);
 }
 boolean historicallyFree(Long facility,LocalDateTime from,LocalDateTime to,Long occurrence,Long ownBatch){
  String sql="select (select count(*) from arena_dev.academy_running_session r where r.academy_id=:a and r.facility_id=:f and r.status not in ('CANCELLED','NO_SHOW') and (:batch=-1 or r.training_batch_id is null or r.training_batch_id<>:batch) and (case when r.status='RESERVED' then r.reserved_start else r.started_at end)<:until and coalesce(case when r.status='RESERVED' then r.reserved_end else r.stopped_at end,:until)>:since)+(select count(*) from arena_dev.training_session t where t.academy_id=:a and t.id<>:occurrence and t.status<>'CANCELLED' and coalesce(t.training_started_at,t.session_date+t.start_time)<:until and coalesce(t.training_ended_at,t.session_date+t.end_time)>:since and (exists(select 1 from arena_dev.training_session_facility x where x.session_id=t.id and x.facility_id=:f) or (not t.assignment_snapshot and exists(select 1 from arena_dev.batch_facility x where x.batch_id=t.batch_id and x.facility_id=:f))))";
  return ((Number)em.createNativeQuery(sql).setParameter("a",tenant).setParameter("f",facility).setParameter("batch",ownBatch==null?-1L:ownBatch).setParameter("occurrence",occurrence==null?-1L:occurrence).setParameter("since",from).setParameter("until",to).getSingleResult()).longValue()==0;
 }
 AcademyPlayArea chooseCourt(List<AcademyPlayArea> options,int preferred,LocalDateTime from,LocalDateTime to){for(int n=0;n<options.size();n++){var f=options.get((preferred+n)%options.size());long active=em.createQuery("select count(s) from AcademyRunningSession s where academyId=:a and facilityId=:f and status='STARTED'",Long.class).setParameter("a",tenant).setParameter("f",f.getId()).getSingleResult();if(active==0&&historicallyFree(f.getId(),from,to,null,null))return f;}return null;}
 void generateRecreation(){
  var eligible=courts.stream().filter(f->enabled.stream().anyMatch(s->s.getId().equals(f.getSportId())&&s.isSessions()&&"BADMINTON".equals(s.getCatalogueCode()))).toList();if(eligible.isEmpty()){gaps.add("No configured supported recreational courts; recreational population skipped.");return;}
  int index=0;for(LocalDate date=first;!date.isAfter(today);date=date.plusDays(1))for(int slot=0;slot<5;slot++){
   em.flush();em.clear();int person=index<100?index:index%7==0?20+Math.floorMod(Objects.hash(seed,index),60):index%20;var time=List.of(LocalTime.of(9,0),LocalTime.of(10,30),LocalTime.of(12,0),LocalTime.of(17,0),LocalTime.of(18,30)).get(slot);var start=date.atTime(time);if(start.plusHours(1).isAfter(LocalDateTime.ofInstant(Clock.systemUTC().instant(),zone)))continue;at(start);
   var f=chooseCourt(eligible,(index%2+2)%eligible.size(),start,start.plusHours(1));if(f==null)continue;String mobile="+120255501"+String.format("%02d",person);String name="Demo Visitor "+String.format("%03d",person+1);
   RunningSessionContracts.SessionView view;
   // Existing customers from real visits are reused for supported reservation advances.
   if(index>=100&&index%20==1){var personId=em.createQuery("select customerId from AcademyRunningSession where academyId=:a and playerName=:n and customerId is not null order by id",Long.class).setParameter("a",tenant).setParameter("n",name).setMaxResults(1).getSingleResult();at(start.minusDays(1));view=running.reserve(jwt,new RunningSessionContracts.Reserve(f.getId(),name,start,start.plusHours(1),null,personId));if(index==121){at(start.plusHours(2));facilityOperations.noShow(jwt,view.id());index++;continue;}facilityOperations.collect(jwt,view.id(),new FacilityOperations.Collection(List.of(new FacilityOperations.Tender(new BigDecimal("100"),"CASH")),prefix+"advance-"+index),key("advance-"+index));at(start);view=running.startReserved(jwt,view.id());}
   else view=running.start(jwt,new RunningSessionContracts.Start(f.getId(),name,index%13==0?null:start.plusHours(1),mobile,null,index%13==0?null:60,null,prefix+" owner-authorized demonstration credit"));
   var session=em.find(AcademyRunningSession.class,view.id());recreation.add(session.getId());
   at(start.plusHours(1));var quote=running.stopQuote(jwt,session.getId());boolean unsettled=index%4==0;var stop=new RunningSessionContracts.Stop(BigDecimal.ZERO,BigDecimal.ZERO,null,false,true,quote.token(),null,"CASH",prefix+"session-"+index);var stopped=running.stop(jwt,session.getId(),stop);
   if(!unsettled){var amount=stopped.outstandingAmount();String method=List.of("CASH","UPI","CARD","BANK_TRANSFER").get(index%4);collections.collect(jwt,new FinanceCollections.Collection(List.of(new FinanceCollections.Selection("SESSION",session.getId(),amount)),List.of(new FinanceCollections.Tender(method,amount,method.equals("CASH")?null:prefix+"session-payment-"+index)),null,true,prefix+" synthetic settlement"),key("session-pay-"+index));}
   index++;
  }
  at(LocalDateTime.ofInstant(Clock.systemUTC().instant(),zone));for(var b:batches)trainingAllocations.sync(jwt,b,replayAt.toLocalDate());
  for(int day=1;day<=Integer.parseInt(env("FUTURE_DAYS"));day++)for(int slot=0;slot<4;slot++){var date=today.plusDays(day);var start=date.atTime(9+slot*3,0);var f=chooseCourt(eligible,slot,start,start.plusHours(1));if(f==null)throw new IllegalStateException("Future booking has no free court");var r=running.reserve(jwt,new RunningSessionContracts.Reserve(f.getId(),"Demo Reservation "+day+"/"+slot,start,start.plusHours(1),null,null));if(day%7==0&&slot==0)running.cancelReservation(jwt,r.id());else if(day==2&&slot==0)running.modifyReservation(jwt,r.id(),new RunningSessionContracts.Reserve(f.getId(),"Demo rescheduled reservation",start.plusMinutes(90),start.plusMinutes(150),null,null));}
  play.series(jwt,new PlayContracts.Series(eligible.get(0).getSportId(),eligible.get(0).getId(),"Demo recurring visitor",today.plusDays(1),last,Set.of(today.plusDays(1).getDayOfWeek().getValue()),LocalTime.of(14,0),LocalTime.of(15,0),"FIXED"),key("recurring-booking").toString());
  gaps.add("Observed PostgreSQL defect: recreational playing-membership purchase inserts no student/session subject and violates the existing payment_subject constraint (PlayOperations.pay). Paid recreational membership/credit usage was not fabricated; customer-only prepaid funding is affected by the same constraint. Student prepaid funding and training session credits remain supported.");
  report.put("historicalRecreationalSessions",index);
 }
 void generateFinanceExtras(){
  for(int i=0;i<12;i++){at(today.minusDays(2+i*6L).atTime(14,0));var invoice=(FinanceDocument)documents.invoice(jwt,new FinanceBilling.Invoice(pupils.get(i),null,null,batches.get(cohort(i)).getSportId(),null,replayAt.toLocalDate().plusDays(7),prefix+" synthetic equipment / event charge",List.of(new FinanceBilling.Line("Demo training equipment",BigDecimal.ONE,BigDecimal.valueOf(250+i*25L)))),key("manual-invoice-"+i));
   if(i<8){var charge=em.createQuery("from AcademyFeeCharge where academyId=:a and invoiceReference=:r",AcademyFeeCharge.class).setParameter("a",tenant).setParameter("r","INV-"+String.format("%06d",invoice.getId())).getSingleResult();var amount=charge.getPayableAmount().divide(i%2==0?new BigDecimal("2"):BigDecimal.ONE,2,RoundingMode.DOWN);collections.collect(jwt,new FinanceCollections.Collection(List.of(new FinanceCollections.Selection("CHARGE",charge.getId(),amount)),List.of(new FinanceCollections.Tender("CASH",amount,null)),null,true,prefix+" partial/full synthetic collection"),key("manual-pay-"+i));
    if(i<5){String kind=List.of("REFUND","BILLING_DEBIT","WAIVER","REVERSAL","BILLING_CREDIT").get(i);Long payment=Set.of("REFUND","REVERSAL").contains(kind)?em.createQuery("select p.id from AcademyPayment p,AcademyPaymentAllocation x where p.academyId=:a and x.academyId=p.academyId and x.paymentId=p.id and x.chargeId=:c order by p.id",Long.class).setParameter("a",tenant).setParameter("c",charge.getId()).setMaxResults(1).getSingleResult():null;
     controls.request(jwt,new FinanceControls.Request(charge.getId(),payment,kind,new BigDecimal("25"),prefix+" owner-authorized synthetic "+kind),key("adjustment-request-"+i));em.flush();var adjustment=em.createQuery("from FinanceAdjustment where academyId=:a and chargeId=:c",FinanceAdjustment.class).setParameter("a",tenant).setParameter("c",charge.getId()).getSingleResult();controls.execute(jwt,adjustment.getId(),new FinanceControls.Execution(adjustment.getVersion(),prefix+"adjustment-"+i,true),key("adjustment-execute-"+i));
    }
   }
  }
  // Deposits remain separate from collections; applying credit must not create another receipt.
  at(today.minusDays(1).atTime(14,0));for(int i=8;i<11;i++){var account=new FinanceCredits.Account("STUDENT",pupils.get(i));credits.advance(jwt,new FinanceCredits.Advance(account,List.of(new FinanceCredits.Tender("CASH",new BigDecimal("500"),null)),true,prefix+" synthetic prepaid deposit"),key("prepaid-"+i));var charge=em.createQuery("from AcademyFeeCharge where academyId=:a and studentId=:s and sourceType='ADDITIONAL'",AcademyFeeCharge.class).setParameter("a",tenant).setParameter("s",pupils.get(i)).getSingleResult();collections.collect(jwt,new FinanceCollections.Collection(List.of(new FinanceCollections.Selection("CHARGE",charge.getId(),new BigDecimal("100"))),List.of(),null,true,prefix+" apply existing prepaid balance",new FinanceCredits.Use(account,new BigDecimal("100"))),key("prepaid-use-"+i));if(i==8){var deposit=em.createQuery("from FinanceCreditEntry where academyId=:a and accountId=:s and accountKind='STUDENT' and kind='DEPOSIT'",FinanceCreditEntry.class).setParameter("a",tenant).setParameter("s",pupils.get(i)).getSingleResult();credits.refund(jwt,new FinanceCredits.Refund(deposit.getFundingPaymentId(),new BigDecimal("50"),prefix+" authorized prepaid refund",null,true),key("prepaid-refund"));}}
  at(today.minusDays(1).atTime(15,0));var siblings=new ArrayList<FinanceCollections.Selection>();BigDecimal familyTotal=BigDecimal.ZERO;
  for(int i=0;i<2;i++){var c=em.createQuery("from AcademyFeeCharge where academyId=:a and studentId=:s and sourceType='ADDITIONAL'",AcademyFeeCharge.class).setParameter("a",tenant).setParameter("s",pupils.get(i)).getSingleResult();BigDecimal applied=em.createQuery("select coalesce(sum(amount),0) from AcademyPaymentAllocation where academyId=:a and chargeId=:c",BigDecimal.class).setParameter("a",tenant).setParameter("c",c.getId()).getSingleResult();var outstanding=c.getPayableAmount().subtract(applied);if(outstanding.signum()>0){siblings.add(new FinanceCollections.Selection("CHARGE",c.getId(),outstanding));familyTotal=familyTotal.add(outstanding);}}
  if(!siblings.isEmpty())collections.collect(jwt,new FinanceCollections.Collection(siblings,List.of(new FinanceCollections.Tender("UPI",familyTotal,prefix+"family-payment")),key("family-0").toString(),true,prefix+" consolidated sibling collection"),key("family-payment"));
  at(today.atTime(5,30));var payments=em.createQuery("from AcademyPayment where academyId=:a and method in ('UPI','CARD','BANK_TRANSFER') and externalReference like :p order by id",AcademyPayment.class).setParameter("a",tenant).setParameter("p",prefix+"%").setMaxResults(12).getResultList();
  for(int i=0;i<payments.size();i++){var p=payments.get(i);reconciliation.observe(jwt,new FinanceReconcile.Observation(p.getId(),0L,p.getMethod(),p.getExternalReference(),i%5==0?p.getAmount().subtract(BigDecimal.ONE):p.getAmount(),prefix+" synthetic statement evidence, no provider access",true,true),key("reconcile-"+i));}
  for(int i=3;i>=1;i--){var date=today.minusDays(i*15L);at(date.plusDays(1).atTime(1,0));var preview=(Map<?,?>)cash.preview(jwt,"BUSINESS",date,null,null);var excluding=(BigDecimal)preview.get("expectedExcludingOpening");var opening=(BigDecimal)preview.get("opening");if(opening==null)opening=BigDecimal.ZERO;cash.close(jwt,new FinanceCash.Closing("BUSINESS",date,null,null,opening,opening.add(excluding).add(i==2?new BigDecimal("10"):BigDecimal.ZERO),null,prefix+" synthetic drawer count"+ (i==2?"; demonstration discrepancy":""),null),key("cash-close-"+date));}
 }
 void verifyIntelligenceLifecycle(){
  intelligence.refreshAcademy(tenant);em.flush();long firstCount=count("IntelligenceAction");intelligence.refreshAcademy(tenant);em.flush();if(firstCount!=count("IntelligenceAction"))throw new IllegalStateException("Alert refresh generated duplicate actions");
  var pending=em.createQuery("select s from TrainingSession s,TrainingBatch b where s.academyId=:a and b.id=s.batchId and b.academyId=s.academyId and b.name like 'Demo %' and s.trainingEndedAt is not null and s.attendanceConfirmedAt is null and s.sessionDate>=:from order by s.sessionDate desc",TrainingSession.class).setParameter("a",tenant).setParameter("from",today.minusDays(29)).setMaxResults(1).getResultList();
  if(!pending.isEmpty()){var session=pending.get(0);var marks=em.createQuery("from AcademyAttendance where academyId=:a and sessionId=:s",AcademyAttendance.class).setParameter("a",tenant).setParameter("s",session.getId()).getResultList().stream().map(row->new SmartAttendanceContracts.Mark(row.getStudentId(),Objects.requireNonNullElse(row.getProposedStatus(),"UNMARKED"),prefix+" actual import review resolves pending register")).toList();at(LocalDateTime.now(zone));attendance.saveRegister(jwt,session.getId(),new SmartAttendanceContracts.Confirmation(marks),true);em.flush();intelligence.refreshAcademy(tenant);em.flush();long resolved=em.createQuery("select count(a) from IntelligenceAction a where academyId=:a and sourceId=:s and sourceType='TRAINING_SESSION' and ruleType='PENDING_ATTENDANCE' and status='RESOLVED'",Long.class).setParameter("a",tenant).setParameter("s",session.getId()).getSingleResult();if(resolved==0)throw new IllegalStateException("Pending-register action did not resolve from actual confirmation");report.put("alertResolution",Map.of("sessionId",session.getId(),"resolvedActions",resolved));}
  report.put("alertRefreshDeduplicated",true);
 }
 Map<String,List<Long>> entityIds(){var ids=new LinkedHashMap<String,List<Long>>();for(String entity:counts().keySet())ids.put(entity,new ArrayList<>(em.createQuery("select id from "+entity+" where academyId=:a order by id",Long.class).setParameter("a",tenant).getResultList()));return ids;}
 void validateApiProjections(){
  var calls=new LinkedHashMap<String,Supplier<Object>>();
  calls.put("business-context",()->ownerDashboard.context(jwt));calls.put("business-overview",()->ownerDashboard.aggregate(jwt,"CUSTOM",first,today,null,null));calls.put("business-live",()->ownerDashboard.live(jwt,null,today));
  calls.put("live-floor",()->running.dashboard(jwt));calls.put("session-history",()->running.history(jwt,first,today,null,null,0,25));
  calls.put("training-context",()->intelligence.context(jwt));
  for(String section:List.of("overview","execution","students","coaches","capacity","attendance","retention","actions","financial"))calls.put("training-"+section,()->intelligence.section(jwt,section,new com.arena.core.intelligence.TrainingIntelligenceQueries.Filter(null,null,null,null,null,today,first,today,0,25)));
  calls.put("finance-context",()->finance.context(jwt));calls.put("finance-overview",()->finance.overview(jwt,"CUSTOM",first,today));calls.put("finance-reports",()->financeReports.report(jwt,"CUSTOM",first,today));calls.put("finance-payments",()->finance.payments(jwt,"CUSTOM",first,today,0));calls.put("finance-directory",()->finance.directory(jwt,new FinanceQueries.Filter(null,null,null,null,null,null,null,null,null,0,25)));calls.put("finance-adjustments",()->controls.list(jwt,0));calls.put("finance-reconciliation",()->reconciliation.list(jwt,0));calls.put("finance-cash",()->cash.list(jwt,0));
  for(String category:List.of("UPCOMING","EXPIRED","AWAITING_PAYMENT","RENEWED","DISCONTINUED"))calls.put("renewals-"+category.toLowerCase(Locale.ROOT),()->membershipDirectory.directory(jwt,Map.of("renewals","true","renewalCategory",category,"expiry","30")));
  calls.put("membership-plans",()->academy.plans(jwt));calls.put("student-memberships",()->membershipBilling.workspace(jwt));calls.put("students-directory",()->students.list(jwt,"Demo",null,0,25));calls.put("training-batches",()->academy.dashboard(jwt,null,today));calls.put("customers",()->club.list(jwt,0));
  calls.put("student-profile",()->students.get(jwt,demoId("AcademyStudent","lastName",null)));calls.put("batch-roster",()->operations.roster(jwt,demoId("TrainingBatch","name",null),0,25));calls.put("batch-history",()->operations.history(jwt,demoId("TrainingBatch","name",null)));calls.put("training-workspace",()->operations.workspace(jwt,today.minusDays(1),today.plusDays(7)));calls.put("smart-register",()->attendance.register(jwt,demoId("TrainingSession",null,"trainingEndedAt is not null")));calls.put("membership-history",()->membershipBilling.history(jwt,demoId("PlayMembership","planName","type='TRAINING' and trainingPlanKind='SESSION'")));
  var results=new LinkedHashMap<String,Object>();var graphCoverage=new LinkedHashMap<String,Object>();
  for(var call:calls.entrySet()){var tx=new TransactionTemplate(manager);tx.setTimeout(120);try{String payload=tx.execute(status->{try{at(LocalDateTime.now(zone));var value=call.getValue().get();return json.writerWithDefaultPrettyPrinter().writeValueAsString(value);}catch(Exception e){throw new IllegalStateException(e);}finally{status.setRollbackOnly();}});Files.writeString(Path.of(env("OUTPUT"),env("DATABASE")+"-api-"+call.getKey()+".json"),payload);var tree=json.readTree(payload);if(tree.has("errors")&&!tree.get("errors").isEmpty())throw new IllegalStateException("Projection reports unavailable widgets: "+tree.get("errors"));if("finance-reports".equals(call.getKey()))verifyFinancialReport(tree);var data=tree.get("data");if(data!=null&&data.has("charts")){var charts=new ArrayList<Map<String,Object>>();for(var chart:data.get("charts"))charts.add(Map.of("id",chart.get("id").asText(),"rows",chart.get("rows").size()));graphCoverage.put(call.getKey(),charts);}results.put(call.getKey(),Map.of("status","PASS","bytes",payload.length(),"topLevelFields",tree.size()));}catch(Exception e){Throwable root=e;while(root.getCause()!=null)root=root.getCause();results.put(call.getKey(),Map.of("status","FAIL","type",root.getClass().getSimpleName(),"detail",Objects.toString(root.getMessage(),"").substring(0,Math.min(800,Objects.toString(root.getMessage(),"").length()))));}System.out.println("DEMO API "+call.getKey()+" "+results.get(call.getKey()));}
  report.put("apiProjectionChecks",results);report.put("graphCoverage",graphCoverage);report.put("apiScope","Real service projections over persisted PostgreSQL data; each check rolls back getter side effects. Does not test HTTP/BFF/OIDC/browser integration; approved session pending.");
 }
 Long demoId(String entity,String name,String extra){var q="select id from "+entity+" where academyId=:a"+(name==null?"":" and "+name+" like :name")+(extra==null?"":" and "+extra)+" order by id desc";var query=em.createQuery(q,Long.class).setParameter("a",tenant);if(name!=null)query.setParameter("name",entity.equals("AcademyStudent")?"Demo%":"Demo %");return query.setMaxResults(1).getSingleResult();}
 void verifyFinancialReport(com.fasterxml.jackson.databind.JsonNode tree){
  var check=new LinkedHashMap<String,Object>();
  for(var movement:tree.get("movements")){String currency=movement.get("currency").asText();var net=movement.get("net").decimalValue();var ledgerTx=new TransactionTemplate(manager);var raw=ledgerTx.execute(status->{status.setRollbackOnly();return (BigDecimal)em.createNativeQuery("select coalesce(sum(amount),0) from arena_dev.academy_payment where academy_id=:a and coalesce(currency,'INR')=:currency and recorded_at>=:from and recorded_at<:through").setParameter("a",tenant).setParameter("currency",currency).setParameter("from",first.atStartOfDay()).setParameter("through",today.plusDays(1).atStartOfDay()).getSingleResult();});if(raw.compareTo(net)!=0)throw new IllegalStateException("Report net does not reconcile to actual dated payment ledger: "+raw+" / "+net);for(String dimension:List.of("day","method","source","sport","staff")){BigDecimal total=BigDecimal.ZERO;for(var row:tree.get(dimension))if(currency.equals(row.get("currency").asText()))total=total.add(row.get("net").decimalValue());if(total.compareTo(net)!=0)throw new IllegalStateException("Financial dimension does not reconcile: "+dimension);}
   for(var balance:tree.get("balances"))if(currency.equals(balance.get("currency").asText())){var effective=balance.get("effectiveCharged").decimalValue();var applied=balance.get("applied").decimalValue();var outstanding=balance.get("outstanding").decimalValue();if(effective.subtract(applied).compareTo(outstanding)!=0)throw new IllegalStateException("Charge / applied / outstanding balance does not reconcile");check.put(currency,Map.of("netCollections",net,"effectiveCharges",effective,"applied",applied,"outstanding",outstanding,"allFiveDimensionsReconcile",true,"rawPaymentLedgerReconciles",true));}}
  report.put("financialReconciliation",check);
 }
 void validate(){
  String a=tenant.toString();var checks=new LinkedHashMap<String,String>();
  checks.put("future attendance","select count(*) from arena_dev.academy_attendance r join arena_dev.training_session s on s.id=r.session_id where r.academy_id="+a+" and s.session_date>date '"+today+"'");
  checks.put("cancelled attendance","select count(*) from arena_dev.academy_attendance r join arena_dev.training_session s on s.id=r.session_id where r.academy_id="+a+" and s.status='CANCELLED'");
  checks.put("attendance outside enrollment","select count(*) from arena_dev.academy_attendance r join arena_dev.academy_enrollment e on e.id=r.enrollment_id join arena_dev.training_session s on s.id=r.session_id where r.academy_id="+a+" and (e.academy_id<>r.academy_id or s.academy_id<>r.academy_id or s.session_date<e.start_date or (e.end_date is not null and s.session_date>e.end_date))");
  checks.put("future payment timestamps","select count(*) from arena_dev.academy_payment where academy_id="+a+" and recorded_at>timestamp '"+LocalDateTime.ofInstant(Clock.systemUTC().instant(),zone).plusSeconds(1)+"'");
  checks.put("future received payments","select count(*) from arena_dev.academy_payment where academy_id="+a+" and payment_date>date '"+today+"'");
  checks.put("payment overallocated","select count(*) from (select p.id,p.amount,coalesce(sum(x.amount),0) allocated from arena_dev.academy_payment p left join arena_dev.academy_payment_allocation x on x.payment_id=p.id and x.academy_id=p.academy_id where p.academy_id="+a+" group by p.id,p.amount having (p.amount>=0 and (coalesce(sum(x.amount),0)>p.amount or coalesce(sum(x.amount),0)<0)) or (p.amount<0 and (coalesce(sum(x.amount),0)<p.amount or coalesce(sum(x.amount),0)>0))) q");
  checks.put("invalid renewal links","select count(*) from arena_dev.play_membership m left join arena_dev.play_membership p on p.id=m.renewal_of where m.academy_id="+a+" and m.renewal_of is not null and (p.id is null or p.academy_id<>m.academy_id or p.student_id<>m.student_id or p.sport_id<>m.sport_id or m.starts_on<=p.ends_on)");
  checks.put("negative session credit balance","select count(*) from arena_dev.play_membership m where m.academy_id="+a+" and m.training_session_credits is not null and m.training_session_credits+coalesce((select sum(c.delta) from arena_dev.training_session_credit c where c.academy_id=m.academy_id and c.membership_id=m.id),0)<0");
  checks.put("duplicate credit revision","select count(*) from (select attendance_id,revision from arena_dev.training_session_credit where academy_id="+a+" group by attendance_id,revision having count(*)>1) q");
  checks.put("negative prepaid funds","select count(*) from (select funding_payment_id from arena_dev.finance_credit_entry where academy_id="+a+" group by funding_payment_id having sum(amount)<0) q");
  checks.put("duplicate invoice collection keys","select count(*) from (select request_key from arena_dev.finance_document where academy_id="+a+" group by request_key having count(*)>1) q");
  checks.put("seed historical sessions still running","select count(*) from arena_dev.academy_running_session where academy_id="+a+" and player_name like 'Demo %' and status='STARTED' and started_at<date '"+today+"'");
  checks.put("seed future completed training","select count(*) from arena_dev.training_session t join arena_dev.training_batch b on b.id=t.batch_id where t.academy_id="+a+" and b.name like 'Demo %' and t.session_date>date '"+today+"' and (t.training_ended_at is not null or t.status='COMPLETED')");
  checks.put("cross tenant allocations","select count(*) from arena_dev.academy_payment_allocation x join arena_dev.academy_payment p on p.id=x.payment_id join arena_dev.academy_fee_charge c on c.id=x.charge_id where x.academy_id="+a+" and (p.academy_id<>x.academy_id or c.academy_id<>x.academy_id)");
  checks.put("overpaid charges","select count(*) from arena_dev.academy_fee_charge c where c.academy_id="+a+" and coalesce((select sum(x.amount) from arena_dev.academy_payment_allocation x where x.academy_id=c.academy_id and x.charge_id=c.id),0)>c.amount+coalesce(c.adjustment_amount,0)");
  checks.put("seed session payment mismatch","select count(*) from arena_dev.academy_running_session s where s.academy_id="+a+" and s.player_name like 'Demo %' and s.paid_amount<>coalesce((select sum(p.amount) from arena_dev.academy_payment p where p.academy_id=s.academy_id and p.session_id=s.id),0)");
  checks.put("alert duplicate source keys","select count(*) from (select dedup_key from arena_dev.intelligence_action where academy_id="+a+" group by dedup_key having count(*)>1) q");
  var results=new LinkedHashMap<String,Long>();for(var c:checks.entrySet()){long n=((Number)em.createNativeQuery(c.getValue()).getSingleResult()).longValue();results.put(c.getKey(),n);System.out.println("DEMO INTEGRITY "+c.getKey()+"="+n);}report.put("integrityViolations",results);if(results.values().stream().anyMatch(n->n!=0))throw new IllegalStateException("Integrity checks failed: "+results);
  var totals=em.createNativeQuery("select coalesce(currency,'INR'),sum(case when amount>0 then amount else 0 end),sum(case when amount<0 then -amount else 0 end),sum(amount),count(*) from arena_dev.academy_payment where academy_id=:a group by coalesce(currency,'INR')").setParameter("a",tenant).getResultList();report.put("actualPaymentLedgerByCurrency",totals);
  report.put("ledgerBasis","Positive receipts less negative refunds/reversals; prepaid application is not a new payment. Compare Finance report dimensions on the same selected period; future renewal projections remain separate.");
 }

}
