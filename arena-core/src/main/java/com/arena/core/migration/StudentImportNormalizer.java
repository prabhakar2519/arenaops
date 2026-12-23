package com.arena.core.migration;
import java.util.*;
import java.time.*;
import java.time.format.*;
import java.math.BigDecimal;
/** Pure, deterministic mapping. Ambiguous dates and generic Mobile columns need explicit owner mapping. */
public final class StudentImportNormalizer    {
  private StudentImportNormalizer()   {
  }
  public static final Set<String> FIELDS=Set.of("externalId","studentCode","fullName","firstName","lastName","dateOfBirth","category","gender","phone","email","guardianName","guardianPhone","guardianEmail","guardianRelationship","guardianConsent","address","emergencyContact","notes","status","sport","batch","coach","plan","startsOn","endsOn","enrollmentStartDate","membershipStatus","membershipFee","outstandingBalance");
  public static Map<String,String> suggestions(List<String> columns)   {
    var aliases=Map.ofEntries(Map.entry("studentname","fullName"),Map.entry("fullname","fullName"),Map.entry("firstname","firstName"),Map.entry("lastname","lastName"),Map.entry("dob","dateOfBirth"),Map.entry("dateofbirth","dateOfBirth"),Map.entry("fathername","guardianName"),Map.entry("mothername","guardianName"),Map.entry("parentname","guardianName"),Map.entry("parentcontact","guardianPhone"),Map.entry("parentphone","guardianPhone"),Map.entry("game","sport"),Map.entry("sportname","sport"),Map.entry("trainingtime","batch"),Map.entry("batchname","batch"),Map.entry("validtill","endsOn"),Map.entry("balancedue","outstandingBalance"),Map.entry("legacyid","externalId"),Map.entry("studentid","externalId"),Map.entry("arenaopsid","studentCode"));
    var result=new LinkedHashMap<String,String>();
    for(String header:columns)   {
      String key=header.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]","");
      String exact=FIELDS.stream().filter(f->f.toLowerCase(Locale.ROOT).equals(key)).findFirst().orElse(aliases.getOrDefault(key,""));
      result.put(header,exact);
    }
    if(result.values().stream().filter("guardianName"::equals).count()>1)result.replaceAll((header,field)->field.equals("guardianName")?"":field);
    return result;
  }
  public static Map<String,String> normalize(Map<String,String> raw,Map<String,String> mapping,String dateFormat,String currency,Map<String,String> transforms)   {
    var out=new LinkedHashMap<String,String>();
    for(var pair:mapping.entrySet())   {
      String field=pair.getValue();
      if(field==null||field.isBlank())continue;
      if(!FIELDS.contains(field))throw new IllegalArgumentException("Unknown destination field: "+field);
      String value=raw.getOrDefault(pair.getKey(),"").strip().replaceAll("[\\t ]+"," ");
      if(value.isEmpty())continue;
      String transform=transforms.getOrDefault(field,"TRIM");
      if(!Set.of("TRIM","UPPERCASE","LOWERCASE").contains(transform))throw new IllegalArgumentException("Choose an explicit supported text transformation.");
      if(transform.equals("UPPERCASE"))value=value.toUpperCase(Locale.ROOT);
      if(transform.equals("LOWERCASE"))value=value.toLowerCase(Locale.ROOT);
      out.merge(field,value,(left,right)->left+(field.equals("sport")?";":" ")+right);
    }
    if(out.containsKey("fullName")&&!out.containsKey("firstName"))   {
      String[] names=out.get("fullName").split(" ",2);
      out.put("firstName",names[0]);
      out.putIfAbsent("lastName",names.length==2?names[1]:"");
    }
    for(String field:List.of("dateOfBirth","startsOn","endsOn","enrollmentStartDate"))if(out.containsKey(field))   {
      String value=out.get(field);
      try   {
        LocalDate date=value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")?LocalDate.parse(value):LocalDate.parse(value,DateTimeFormatter.ofPattern(dateFormat==null?"uuuu-MM-dd":dateFormat.replace("yyyy","uuuu"),Locale.ROOT).withResolverStyle(ResolverStyle.STRICT));
        out.put(field,date.toString());
      }
      catch(Exception e)   {
        throw new IllegalArgumentException("Invalid or ambiguous "+field+"; choose the source date format explicitly.");
      }
    }
    for(String field:List.of("phone","guardianPhone"))if(out.containsKey(field))   {
      String v=out.get(field).replaceAll("[\\s()\\-]","");
      if(!v.matches("\\+?[0-9]{5,18}"))throw new IllegalArgumentException("Invalid "+field+". Preserve source identifiers as text.");
      out.put(field,v);
    }
    for(String field:List.of("email","guardianEmail"))if(out.containsKey(field))out.put(field,out.get(field).toLowerCase(Locale.ROOT));
    for(String field:List.of("status","category","membershipStatus"))if(out.containsKey(field))   {
      String v=out.get(field).toUpperCase(Locale.ROOT);
      v=switch(v)   {
        case "ENABLED"->"ACTIVE";
        case "DISABLED"->"INACTIVE";
        case "MINOR"->"CHILD";
        default->v;
      }
      ;
      out.put(field,v);
    }
    if(!out.containsKey("category")&&out.containsKey("dateOfBirth"))out.put("category",Period.between(LocalDate.parse(out.get("dateOfBirth")),LocalDate.now()).getYears()<18?"CHILD":"ADULT");
    for(String field:List.of("membershipFee","outstandingBalance"))if(out.containsKey(field))out.put(field,money(out.get(field),currency).toPlainString());
    return out;
  }
  public static BigDecimal money(String value,String currency)   {
    if(currency!=null&&!currency.equals("INR"))throw new IllegalArgumentException("This academy ledger currently supports INR only.");
    try   {
      String raw=value.strip().replace("₹","").replace("INR","").strip();
      if(!raw.matches("[0-9]+(,[0-9]{2,3})*(\\.[0-9]{1,2})?"))throw new IllegalArgumentException();
      var amount=new BigDecimal(raw.replace(",","")).setScale(2);
      if(amount.precision()>12)throw new IllegalArgumentException();
      return amount;
    }
    catch(Exception e)   {
      throw new IllegalArgumentException("Monetary values must be nonnegative INR amounts with at most two decimals.");
    }
  }
}
