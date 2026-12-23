package com.arena.core.finance;

import com.arena.core.training.*;
import com.arena.core.repository.CustomerRepository;
import com.arena.core.dashboard.DashboardPeriod;
import com.arena.core.exception.*;
import com.arena.core.service.AuditService;
import com.arena.core.enums.AuditActorType;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional @lombok.RequiredArgsConstructor
public class FinanceService {
 private final AcademyAuthorization auth;
 private final CustomerRepository customers;
 private final AcademySportRepository sports;
 private final FinanceQueries queries;
 private final AuditService audit;
 @PersistenceContext private EntityManager em;
 public record SettingsInput(@NotNull Long version,@NotNull @Pattern(regexp="[A-Z]{3}") String currency,boolean legacyCurrencyConfirmed,@NotNull LocalTime businessDayCutoff,@NotNull @Pattern(regexp="DISABLED|DAILY|SHIFT") String closingMode,boolean blindCount){}
 public FinanceSettings settings(Long academy){var settings=em.find(FinanceSettings.class,academy);if(settings!=null)return settings;settings=new FinanceSettings();settings.setAcademyId(academy);return settings;}
 public ZoneId zone(Long academy){return customers.findById(academy).map(c->c.getTrainingTimezone()).filter(z->z!=null&&!z.isBlank()).map(ZoneId::of).orElse(ZoneId.of("Asia/Kolkata"));}
 public LocalDate businessDate(Long academy){var settings=settings(academy);var now=LocalDateTime.now(zone(academy));return now.toLocalTime().isBefore(settings.getBusinessDayCutoff())?now.toLocalDate().minusDays(1):now.toLocalDate();}
 /** Platform default business currency for businesses that have never saved one (applies to their history too). */
 public static final String DEFAULT_CURRENCY="INR";
 /** Saved business currency, or the platform default when none has been saved. */
 public static String effectiveCurrency(FinanceSettings s){return s==null||s.getCurrency()==null?DEFAULT_CURRENCY:s.getCurrency();}
 /** History without a saved currency uses the platform default; a saved currency still needs explicit history confirmation. */
 public static boolean effectiveLegacyConfirmed(FinanceSettings s){return s==null||s.getCurrency()==null||s.isLegacyCurrencyConfirmed();}
 public String legacyCurrency(Long academy){var s=settings(academy);return effectiveLegacyConfirmed(s)?effectiveCurrency(s):"UNVERIFIED";}
 public Map<String,Object> context(Jwt jwt){var a=auth.operations(jwt);var s=settings(a.academyId());var result=new LinkedHashMap<String,Object>();result.put("currency",effectiveCurrency(s));result.put("legacyCurrencyConfirmed",effectiveLegacyConfirmed(s));result.put("version",s.getVersion()==null?0:s.getVersion());result.put("businessDayCutoff",s.getBusinessDayCutoff());result.put("closingMode",s.getClosingMode());result.put("blindCount",s.isBlindCount());result.put("timezone",zone(a.academyId()).getId());result.put("businessDate",businessDate(a.academyId()));result.put("owner",a.owner());result.put("userId",a.user().getId());result.put("canCollect",a.permitted("COLLECT_FEES"));var permissions=new ArrayList<Map<String,Object>>();if(a.owner()){for(String kind:List.of("WAIVER","BILLING_CREDIT","BILLING_DEBIT","REFUND","REVERSAL"))permissions.add(Map.of("kind",kind,"canApprove",true,"canExecute",true));}else{for(var permission:em.createQuery("from FinanceAuthority where academyId=:a and userId=:u",FinanceAuthority.class).setParameter("a",a.academyId()).setParameter("u",a.user().getId()).getResultList())permissions.add(Map.of("kind",permission.getKind(),"canApprove",permission.isCanApprove(),"canExecute",permission.isCanExecute()));}result.put("adjustmentPermissions",permissions);result.put("sports",sports.findByAcademyIdOrderByName(a.academyId()).stream().filter(AcademySport::isActive).map(v->Map.of("id",v.getId(),"name",v.getName(),"training",v.isTraining(),"sessions",v.isSessions())).toList());return result;}
 public Object configure(Jwt jwt,SettingsInput r){var a=auth.owner(jwt);try{Currency.getInstance(r.currency());}catch(IllegalArgumentException e){throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}var s=settings(a.academyId());if(!Objects.equals(s.getVersion()==null?0:s.getVersion(),r.version()))throw new ArenaOpsException(ErrorCode.RECORD_CHANGED);
  // Never silently relabel previously verified monetary history.
  if(s.getCurrency()!=null&&!s.getCurrency().equals(r.currency())||s.isLegacyCurrencyConfirmed()&&!r.legacyCurrencyConfirmed())throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
  s.setCurrency(r.currency());s.setLegacyCurrencyConfirmed(r.legacyCurrencyConfirmed());s.setBusinessDayCutoff(r.businessDayCutoff());s.setClosingMode(r.closingMode());s.setBlindCount(r.blindCount());if(!em.contains(s))em.persist(s);em.flush();audit.record("FINANCE_SETTINGS_CHANGED",a.academyId(),AuditActorType.CUSTOMER,a.user().getUsername(),null,null,null,"currency="+r.currency()+";legacyVerified="+r.legacyCurrencyConfirmed()+";cutoff="+r.businessDayCutoff());return context(jwt);}
 public DashboardPeriod period(Long academy,String preset,LocalDate from,LocalDate to){var cutoff=settings(academy).getBusinessDayCutoff();var now=LocalDateTime.now(zone(academy));var shifted=now.minusSeconds(cutoff.toSecondOfDay());if("FINANCIAL_YEAR".equals(preset)){int year=shifted.getMonthValue()<4?shifted.getYear()-1:shifted.getYear();from=LocalDate.of(year,4,1);to=shifted.toLocalDate();preset="CUSTOM";}
  try{var p=DashboardPeriod.resolve(Objects.requireNonNullElse(preset,"MONTH"),from,to,shifted);return new DashboardPeriod(p.from().plusSeconds(cutoff.toSecondOfDay()),p.to().plusSeconds(cutoff.toSecondOfDay()),p.previousFrom().plusSeconds(cutoff.toSecondOfDay()),p.previousTo().plusSeconds(cutoff.toSecondOfDay()),p.granularity());}catch(IllegalArgumentException e){throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);}}
 public Object overview(Jwt jwt,String preset,LocalDate from,LocalDate to){var a=auth.operations(jwt);var p=period(a.academyId(),preset,from,to);return Map.of("balances",queries.balances(a.academyId(),legacyCurrency(a.academyId()),null,businessDate(a.academyId())),"movements",queries.movements(a.academyId(),legacyCurrency(a.academyId()),p.from(),p.to()),"aging",queries.aging(a.academyId(),legacyCurrency(a.academyId()),businessDate(a.academyId())),"period",p,"balanceAsOf",LocalDateTime.now(zone(a.academyId())));}
 public Object directory(Jwt jwt,FinanceQueries.Filter f){var a=auth.operations(jwt);return queries.directory(a.academyId(),legacyCurrency(a.academyId()),f);}
 public Object payments(Jwt jwt,String preset,LocalDate from,LocalDate to,int page){var a=auth.operations(jwt);var p=period(a.academyId(),preset,from,to);return queries.payments(a.academyId(),legacyCurrency(a.academyId()),p.from(),p.to(),page);}
 public record Recipient(String kind,Long id,String name,String reference){}
 public Object recipients(Jwt jwt,String search){var a=auth.operations(jwt);if(search.length()>160)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);var pattern="%"+search.toLowerCase(Locale.ROOT).replace("!","!!").replace("%","!%").replace("_","!_")+"%";var result=new ArrayList<Recipient>();
  for(var c:em.createQuery("from com.arena.core.publicclub.ClubCustomer where academyId=:a and deletedAt is null and lower(name) like :s escape '!' order by name,id",com.arena.core.publicclub.ClubCustomer.class).setParameter("a",a.academyId()).setParameter("s",pattern).setMaxResults(20).getResultList())result.add(new Recipient("CUSTOMER",c.getId(),c.getName(),"Customer #"+c.getId()));
  if(sports.findByAcademyIdOrderByName(a.academyId()).stream().anyMatch(v->v.isActive()&&v.isTraining()))for(var st:em.createQuery("from com.arena.core.students.AcademyStudent where academyId=:a and (lower(concat(firstName,' ',coalesce(lastName,''))) like :s escape '!' or lower(studentCode) like :s escape '!') order by firstName,id",com.arena.core.students.AcademyStudent.class).setParameter("a",a.academyId()).setParameter("s",pattern).setMaxResults(20).getResultList())result.add(new Recipient("STUDENT",st.getId(),st.getFirstName()+" "+Objects.requireNonNullElse(st.getLastName(),""),st.getStudentCode()));return result;
 }
 public Map<String,Object> branding(Long academy){var c=customers.findById(academy).orElseThrow(()->new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND));var result=new LinkedHashMap<String,Object>();result.put("name",Optional.ofNullable(c.getBusinessDisplayName()).filter(v->!v.isBlank()).orElse(Optional.ofNullable(c.getOrganizationName()).orElse(c.getCustomerName())));result.put("phone",c.getPublicPhone());result.put("email",c.getPublicContactEmail());result.put("address",c.getAddressLine());return result;}
 public Object currency(Jwt jwt){var a=auth.actor(jwt);var s=settings(a.academyId());var result=new LinkedHashMap<String,Object>();result.put("currency",effectiveCurrency(s));result.put("legacyCurrencyConfirmed",effectiveLegacyConfirmed(s));return result;}
 public Object staff(Jwt jwt){var a=auth.owner(jwt);return em.createQuery("select id,coalesce(displayName,username),role from AppUserEntity where customerId=:a and isActive=true order by username",Object[].class).setParameter("a",a.academyId()).setMaxResults(100).getResultList().stream().map(row->Map.of("id",row[0],"name",row[1],"role",row[2])).toList();}
}
