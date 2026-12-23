package com.arena.core.migration;
import com.arena.core.admission.*;
import com.arena.core.students.*;
import com.arena.core.training.*;
import com.arena.core.play.PlayMembership;
import com.arena.core.exception.*;
import com.arena.core.facility.FacilityFailure;
import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import java.math.BigDecimal;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service @Transactional @lombok.RequiredArgsConstructor public class StudentMigrationService    {
  private final EntityManager em;
  private final AcademyAuthorization auth;
  private final List<ImportSourceAdapter> adapters;
  private final ObjectMapper json;
  private final StudentAdmissionService admissions;
  private final AcademyStudentService students;
  private final TrainingOperationsService training;
  private final LegacyTrainingMigration legacy;
  public static final int MAX_FILE=8*1024*1024;
  private static final Set<String> TERMINAL=Set.of("IMPORTED","UPDATED","LINKED","SKIPPED");
  public record Configuration(Long version,Map<String,String> mapping,Map<String,String> transformations,Map<String,Map<String,Long>> dependencies,String sheet,int headerRow,String delimiter,String encoding,String dateFormat,String currency,String existingStrategy,String financialStrategy,LocalDate cutoverDate,boolean guardianAuthorizationConfirmed)   {
  }
  public record Resolution(String action,Long targetStudentId,List<String> approvedFields,Map<String,String> corrections)   {
  }
  public record Approval(Long version,boolean allowPartial,BigDecimal expectedOpeningBalance,boolean financialReconciled)   {
  }
  private AcademyAuthorization.Actor owner(Jwt jwt)   {
    return auth.owner(jwt);
  }
  private MigrationJob job(Jwt jwt,Long id)   {
    var a=owner(jwt);
    var job=em.find(MigrationJob.class,id,LockModeType.PESSIMISTIC_WRITE);
    if(job==null||!a.academyId().equals(job.getAcademyId()))throw new ArenaOpsException(ErrorCode.RESOURCE_NOT_FOUND);
    return job;
  }
  private Map<String,Object> object(String value)   {
    try   {
      return json.readValue(value,new TypeReference<LinkedHashMap<String,Object>>()   {
      }
      );
    }
    catch(Exception e)   {
      throw new IllegalStateException("Stored migration data is invalid.");
    }
  }
  private Map<String,String> strings(String value)   {
    try   {
      return json.readValue(value,new TypeReference<LinkedHashMap<String,String>>()   {
      }
      );
    }
    catch(Exception e)   {
      throw new IllegalStateException("Stored row data is invalid.");
    }
  }
  private String encode(Object value)   {
    try   {
      return json.writeValueAsString(value);
    }
    catch(Exception e)   {
      throw new IllegalArgumentException("Migration data cannot be encoded.");
    }
  }
  private Configuration config(MigrationJob j)   {
    try   {
      return json.readValue(j.getConfiguration(),Configuration.class);
    }
    catch(Exception e)   {
      throw new IllegalArgumentException("Configure field mapping before validation.");
    }
  }
  private void editable(MigrationJob j)   {
    if(Set.of("APPROVED","PROCESSING","CANCELLED").contains(j.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_STATE);
  }
  public Map<String,Object> upload(Jwt jwt,byte[] bytes,String filename,String type,String system,UUID key)   {
    var a=owner(jwt);
    if(bytes.length==0||bytes.length>MAX_FILE||filename==null||filename.length()>160||!Set.of("CSV","EXCEL").contains(type)||system==null||system.toUpperCase(Locale.ROOT).startsWith("ARENAOPS_")||!system.matches("[A-Za-z0-9._-]{1,80}"))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    String hash=admissions.hash(Base64.getEncoder().encodeToString(bytes));
    var prior=em.createQuery("from MigrationJob where academyId=:a and requestKey=:k",MigrationJob.class).setParameter("a",a.academyId()).setParameter("k",key.toString()).getResultList();
    if(!prior.isEmpty())   {
      if(!prior.get(0).getFileHash().equals(hash))throw new ArenaOpsException(ErrorCode.REQUEST_ALREADY_USED);
      return view(prior.get(0));
    }
    if(filename.toLowerCase(Locale.ROOT).endsWith(".xlsm")||type.equals("CSV")&&!filename.toLowerCase(Locale.ROOT).endsWith(".csv")||type.equals("EXCEL")&&!filename.toLowerCase(Locale.ROOT).matches(".*\\.xlsx?"))invalid("Choose a CSV, XLS or XLSX file; macro-enabled files are not supported.");
    var table=read(type,bytes,new ImportSourceAdapter.Options(null,1,null,null));
    if(table.rows().isEmpty())invalid("No data rows were found.");
    var j=new MigrationJob();
    j.setAcademyId(a.academyId());
    j.setRequestKey(key.toString());
    j.setFileName(filename);
    j.setSourceType(type);
    j.setSourceSystem(system);
    j.setFileHash(hash);
    j.setRequestedBy(a.user().getUsername());
    j.setCutoverDate(LocalDate.now());
    j.setStatus("MAPPING_REQUIRED");
    em.persist(j);
    em.flush();
    var file=new MigrationSourceFile();
    file.setJobId(j.getId());
    file.setContent(bytes);
    em.persist(file);
    j.setConfiguration(encode(new Configuration(null,StudentImportNormalizer.suggestions(table.columns()),Map.of(),Map.of(),table.sheets().isEmpty()?null:table.sheets().get(0),1,null,"UTF-8","uuuu-MM-dd","INR","INSERT_ONLY","OPENING_BALANCES",LocalDate.now(),false)));
    stage(j,table);
    em.flush();
    return view(j);
  }
  private void invalid(String message)   {
    throw new FacilityFailure(ErrorCode.INVALID_REQUEST,"MIGRATION_VALIDATION",Map.of("source",message),List.of());
  }
  private ImportSourceAdapter.SourceTable read(String type,byte[] bytes,ImportSourceAdapter.Options options)   {
    try   {
      return adapters.stream().filter(a->a.supportedType().equals(type)).findFirst().orElseThrow().read(bytes,options);
    }
    catch(IllegalArgumentException e)   {
      invalid(e.getMessage());
      return null;
    }
  }
  private void stage(MigrationJob job,ImportSourceAdapter.SourceTable table)   {
    job.setSourceSchema(encode(Map.of("sheets",table.sheets(),"columns",table.columns(),"preview",table.rows().stream().limit(5).toList())));
    em.createQuery("delete from MigrationRow where jobId=:j").setParameter("j",job.getId()).executeUpdate();
    int n=0;
    for(var data:table.rows())   {
      var row=new MigrationRow();
      row.setAcademyId(job.getAcademyId());
      row.setJobId(job.getId());
      row.setRowNumber(++n);
      row.setOriginalData(encode(data));
      em.persist(row);
      if(n%100==0)em.flush();
    }
    job.setTotalRecords(n);
  }
  public List<Map<String,Object>> list(Jwt jwt,int page)   {
    var a=owner(jwt);
    if(page<0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    return em.createQuery("from MigrationJob where academyId=:a order by id desc",MigrationJob.class).setParameter("a",a.academyId()).setFirstResult(page*20).setMaxResults(20).getResultList().stream().map(this::view).toList();
  }
  public Map<String,Object> get(Jwt jwt,Long id)   {
    return view(job(jwt,id));
  }
  public Map<String,Object> rows(Jwt jwt,Long id,int page,String status)   {
    var j=job(jwt,id);
    if(page<0)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    String filter=status==null||status.isBlank()?"":" and status=:s";
    var q=em.createQuery("from MigrationRow where jobId=:j"+filter+" order by rowNumber",MigrationRow.class).setParameter("j",id);
    var count=em.createQuery("select count(r) from MigrationRow r where r.jobId=:j"+(filter.isEmpty()?"":" and r.status=:s"),Long.class).setParameter("j",id);
    if(!filter.isEmpty())   {
      q.setParameter("s",status);
      count.setParameter("s",status);
    }
    return Map.of("content",q.setFirstResult(page*25).setMaxResults(25).getResultList().stream().map(r->   {
      var out=new LinkedHashMap<String,Object>();out.put("id",r.getId());out.put("rowNumber",r.getRowNumber());out.put("original",object(r.getOriginalData()));out.put("normalized",object(r.getNormalizedData()));out.put("resolution",object(r.getResolution()));out.put("status",r.getStatus());out.put("error",r.getError());out.put("matchType",r.getMatchType());out.put("targetStudentId",r.getTargetStudentId());out.put("resultStudentId",r.getResultStudentId());if(r.getTargetStudentId()!=null)out.put("previous",students.get(jwt,r.getTargetStudentId()));return out;
    }
    ).toList(),"totalElements",count.getSingleResult(),"number",page);
  }
  private Map<String,Object> view(MigrationJob j)   {
    var out=new LinkedHashMap<String,Object>();
    out.put("id",j.getId());
    out.put("version",j.getVersion());
    out.put("fileName",j.getFileName());
    out.put("sourceType",j.getSourceType());
    out.put("sourceSystem",j.getSourceSystem());
    out.put("status",j.getStatus());
    out.put("createdAt",j.getCreatedAt());
    out.put("completedAt",j.getCompletedAt());
    out.put("requestedBy",j.getRequestedBy());
    out.put("approvedBy",j.getApprovedBy());
    out.put("totalRecords",j.getTotalRecords());
    out.put("configuration",object(j.getConfiguration()));
    out.put("reconciliation",object(j.getReconciliation()));
    var counts=new LinkedHashMap<String,Long>();
    for(Object[] item:em.createQuery("select status,count(r) from MigrationRow r where jobId=:j group by status",Object[].class).setParameter("j",j.getId()).getResultList())counts.put((String)item[0],(Long)item[1]);
    out.put("counts",counts);
    out.putAll(object(j.getSourceSchema()));
    return out;
  }
  public Map<String,Object> configure(Jwt jwt,Long id,Configuration c)   {
    var j=job(jwt,id);
    editable(j);
    if(!Objects.equals(j.getVersion(),c.version())||c.mapping()==null||c.mapping().size()>80||c.cutoverDate()==null||c.cutoverDate().isAfter(LocalDate.now())||!Set.of("INSERT_ONLY","SELECTIVE_UPDATE","MANUAL").contains(c.existingStrategy())||!Set.of("FRESH_START","OPENING_BALANCES").contains(c.financialStrategy()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(count(j,"IMPORTED")+count(j,"UPDATED")+count(j,"LINKED")>0)invalid("Completed rows cannot be remapped. Correct failed rows individually, or create a new import using the same source-system identifier.");
    var sourceFile=em.find(MigrationSourceFile.class,j.getId());
    if(sourceFile==null)invalid("The source file has expired under the retention policy. Upload it again.");
    var table=read(j.getSourceType(),sourceFile.getContent(),new ImportSourceAdapter.Options(c.sheet(),c.headerRow(),c.delimiter(),c.encoding()));
    for(var header:c.mapping().keySet())if(!table.columns().contains(header))invalid("Mapping references an unknown source column.");
    if(c.mapping().isEmpty())c=new Configuration(c.version(),StudentImportNormalizer.suggestions(table.columns()),c.transformations(),c.dependencies(),c.sheet(),c.headerRow(),c.delimiter(),c.encoding(),c.dateFormat(),c.currency(),c.existingStrategy(),c.financialStrategy(),c.cutoverDate(),c.guardianAuthorizationConfirmed());
    j.setConfiguration(encode(c));
    j.setCutoverDate(c.cutoverDate());
    j.setExistingStrategy(c.existingStrategy());
    j.setFinancialStrategy(c.financialStrategy());
    j.setStatus("VALIDATION_REQUIRED");
    j.setApprovedBy(null);
    j.setUpdatedAt(Instant.now());
    stage(j,table);
    em.flush();
    return view(j);
  }
  private long count(MigrationJob j,String status)   {
    return em.createQuery("select count(r) from MigrationRow r where jobId=:j and status=:s",Long.class).setParameter("j",j.getId()).setParameter("s",status).getSingleResult();
  }
  public Map<String,Object> resolve(Jwt jwt,Long id,Long rowId,Resolution resolution)   {
    var j=job(jwt,id);
    editable(j);
    var row=em.find(MigrationRow.class,rowId);
    if(row==null||!id.equals(row.getJobId())||!j.getAcademyId().equals(row.getAcademyId())||TERMINAL.contains(row.getStatus()))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    if(!Set.of("NEW","LINK","UPDATE","SKIP","LATER").contains(resolution.action()))invalid("Choose a supported row resolution.");
    if(resolution.targetStudentId()!=null)students.get(jwt,resolution.targetStudentId());
    if(resolution.approvedFields()!=null&&!StudentImportNormalizer.FIELDS.containsAll(resolution.approvedFields()))invalid("Choose supported update fields.");
    row.setResolution(encode(resolution));
    row.setStatus("VALIDATION_REQUIRED");
    j.setStatus("VALIDATION_REQUIRED");
    j.setApprovedBy(null);
    j.setUpdatedAt(Instant.now());
    em.flush();
    return view(j);
  }
  public Map<String,Object> validate(Jwt jwt,Long id)   {
    var j=job(jwt,id);
    editable(j);
    var c=config(j);
    BigDecimal source=BigDecimal.ZERO,proposed=BigDecimal.ZERO;
    int unresolvedFinancial=0;
    var identities=new HashSet<String>();
    var names=new HashSet<String>();
    var planned=new HashMap<Long,List<AcademyEnrollment>>();
    int activeMemberships=0,expiredMemberships=0;
    int offset=0;
    for(;;)   {
      var chunk=em.createQuery("from MigrationRow where jobId=:j order by rowNumber",MigrationRow.class).setParameter("j",id).setFirstResult(offset).setMaxResults(100).getResultList();
      if(chunk.isEmpty())break;
      for(var row:chunk)   {
        boolean terminal=TERMINAL.contains(row.getStatus());
        try   {
          if(!terminal)validateRow(jwt,j,c,row);
          if(row.getRecordKey()!=null&&!identities.add(row.getRecordKey())&&!terminal)   {
            row.setStatus("REVIEW");
            row.setError("Repeated source identity within this job. Review or skip this record.");
          }
          var normalized=strings(row.getNormalizedData());
          if(row.getStatus().equals("READY")&&row.getTargetStudentId()==null)   {
            String name=(normalized.getOrDefault("firstName","")+" "+normalized.getOrDefault("lastName","")).strip().toLowerCase(Locale.ROOT);
            if(!names.add(name)&&!Objects.toString(object(row.getResolution()).get("action"),"").equals("NEW"))   {
              row.setStatus("REVIEW");
              row.setMatchType("POSSIBLE_DUPLICATE");
              row.setError("A similar name occurs earlier in this source. Explicitly confirm a separate new student or resolve the identity.");
            }
            else for(Long batchId:dependencyIds(j,c,normalized,"batch",TrainingBatch.class))   {
              var b=em.find(TrainingBatch.class,batchId);
              var proposedRows=planned.computeIfAbsent(batchId,k->new ArrayList<>(em.createQuery("from AcademyEnrollment where academyId=:a and batchId=:b",AcademyEnrollment.class).setParameter("a",j.getAcademyId()).setParameter("b",batchId).getResultList()));
              var from=date(normalized,"enrollmentStartDate",c.cutoverDate());
              if(b.getCapacity()!=null&&EnrollmentRules.maximum(proposedRows,from,null)>=b.getCapacity())   {
                row.setStatus("REVIEW");
                row.setError("Batch capacity would be exceeded by the combined staged assignments.");
              }
              else   {
                var proposedEnrollment=new AcademyEnrollment();
                proposedEnrollment.setStartDate(from);
                proposedEnrollment.setStatus("ACTIVE");
                proposedRows.add(proposedEnrollment);
              }
            }
          }
          if(normalized.containsKey("plan")&&normalized.containsKey("endsOn"))   {
            if(date(normalized,"endsOn",null).isBefore(LocalDate.now()))expiredMemberships++;
            else if(!normalized.getOrDefault("membershipStatus","ACTIVE").equals("CANCELLED"))activeMemberships++;
          }
          var balance=amount(normalized,"outstandingBalance");
          source=source.add(balance);
          if(row.getStatus().equals("READY")&&!c.financialStrategy().equals("FRESH_START")&&row.getTargetStudentId()==null)proposed=proposed.add(balance);
          else if(balance.signum()>0&&!terminal&&!row.getStatus().equals("SKIPPED"))unresolvedFinancial++;
        }
        catch(IllegalArgumentException|ArenaOpsException e)   {
          row.setStatus("REVIEW");
          row.setError(safe(e));
          if(!object(row.getOriginalData()).isEmpty())unresolvedFinancial++;
        }
        em.flush();
      }
      offset+=chunk.size();
    }
    var rec=new LinkedHashMap<String,Object>();
    rec.put("sourceRecords",j.getTotalRecords());
    rec.put("sourceActiveMemberships",activeMemberships);
    rec.put("sourceExpiredMemberships",expiredMemberships);
    rec.put("sourceOutstanding",source.toPlainString());
    rec.put("proposedOpeningBalance",proposed.toPlainString());
    rec.put("difference",source.subtract(proposed).toPlainString());
    rec.put("unresolvedFinancialRecords",unresolvedFinancial);
    rec.put("historicalPayments","NOT_SUPPORTED");
    rec.put("cutoverDate",c.cutoverDate());
    j.setReconciliation(encode(rec));
    j.setStatus(count(j,"READY")>0?"READY":"VALIDATION_REQUIRED");
    j.setUpdatedAt(Instant.now());
    em.flush();
    return view(j);
  }
  private String safe(Exception e)   {
    if(e instanceof IllegalArgumentException)return e.getMessage()==null?"Review source values.":e.getMessage().substring(0,Math.min(1800,e.getMessage().length()));
    if(e instanceof FacilityFailure f&&!f.getFields().isEmpty())return String.join(" ",f.getFields().values());
    return "Business validation rejected this row. Review identity, authorization, dates and batch capacity.";
  }
  private void validateRow(Jwt jwt,MigrationJob j,Configuration c,MigrationRow row)   {
    var raw=new LinkedHashMap<>(strings(row.getOriginalData()));
    var mapping=new LinkedHashMap<>(c.mapping());
    var resolution=object(row.getResolution());
    if(resolution.get("corrections") instanceof Map<?,?> corrections)for(var entry:corrections.entrySet())   {
      String field=entry.getKey().toString(),value=Objects.toString(entry.getValue(),"");
      if(StudentImportNormalizer.FIELDS.contains(field)&&!value.isBlank())   {
        mapping.entrySet().removeIf(e->field.equals(e.getValue()));
        String header="__ARENAOPS_CORRECTION_"+field;
        raw.put(header,value);
        mapping.put(header,field);
      }
    }
    var normalized=StudentImportNormalizer.normalize(raw,mapping,c.dateFormat(),c.currency(),c.transformations()==null?Map.of():c.transformations());
    row.setNormalizedData(encode(normalized));
    row.setError(null);
    row.setTargetStudentId(null);
    row.setTargetVersion(null);
    row.setMatchType("NEW");
    String fingerprint=admissions.hash(new TreeMap<>(normalized));
    String key=normalized.containsKey("externalId")?"EXT:"+normalized.get("externalId"):"HASH:"+fingerprint;
    if(key.length()>160)throw new IllegalArgumentException("External IDs must not exceed 156 characters.");
    row.setRecordKey(key);
    String action=Objects.toString(resolution.get("action"),"");
    if(action.equals("SKIP"))   {
      row.setStatus("SKIPPED");
      return;
    }
    if(action.equals("LATER"))throw new IllegalArgumentException("Record explicitly retained for later resolution.");
    var links=em.createQuery("from StudentSourceIdentity where academyId=:a and sourceSystem=:s and recordKey=:k",StudentSourceIdentity.class).setParameter("a",j.getAcademyId()).setParameter("s",j.getSourceSystem()).setParameter("k",key).getResultList();
    Long target=!links.isEmpty()?links.get(0).getStudentId():null;
    if(normalized.containsKey("studentCode"))   {
      var existing=em.createQuery("from AcademyStudent where academyId=:a and studentCode=:c",AcademyStudent.class).setParameter("a",j.getAcademyId()).setParameter("c",normalized.get("studentCode")).getResultList();
      if(existing.isEmpty())throw new IllegalArgumentException("ArenaOps student ID was not found in this academy; source IDs belong in External ID.");
      if(target!=null&&!target.equals(existing.get(0).getId()))throw new IllegalArgumentException("External identity and ArenaOps ID disagree.");
      target=existing.get(0).getId();
    }
    if(resolution.get("targetStudentId") instanceof Number selected)   {
      Long chosen=selected.longValue();
      students.get(jwt,chosen);
      if(target!=null&&!target.equals(chosen))throw new IllegalArgumentException("Resolution contradicts the established source identity.");
      target=chosen;
    }
    if(action.equals("NEW")&&target!=null)throw new IllegalArgumentException("An established source identity cannot become another student.");
    if(target!=null)   {
      var existing=students.get(jwt,target);
      row.setTargetStudentId(target);
      row.setTargetVersion(existing.version());
      row.setMatchType("EXISTING");
      if(action.equals("UPDATE"))   {
        if(!c.existingStrategy().equals("SELECTIVE_UPDATE")||!(resolution.get("approvedFields") instanceof List<?> fields)||fields.isEmpty())throw new IllegalArgumentException("Enable selective updates and approve individual nonempty fields.");
      }
      else if(action.equals("LINK"))   {
        row.setStatus("READY");
        return;
      }
      else   {
        if(c.existingStrategy().equals("INSERT_ONLY"))   {
          row.setStatus("SKIPPED");
          row.setResultStudentId(target);
          return;
        }
        throw new IllegalArgumentException("Confirm Link, Selective update or Skip for this existing record.");
      }
    }
    else if(!action.equals("NEW"))   {
      String first=normalized.getOrDefault("firstName","");
      String last=normalized.getOrDefault("lastName","");
      if(!first.isBlank()&&em.createQuery("select count(s) from AcademyStudent s where s.academyId=:a and lower(s.firstName)=:f and lower(s.lastName)=:l",Long.class).setParameter("a",j.getAcademyId()).setParameter("f",first.toLowerCase(Locale.ROOT)).setParameter("l",last.toLowerCase(Locale.ROOT)).getSingleResult()>0)   {
        row.setMatchType("POSSIBLE_DUPLICATE");
        throw new IllegalArgumentException("A similar student name exists. Review identity; guardian phone alone never merges students.");
      }
    }
    var sportIds=dependencyIds(j,c,normalized,"sport",AcademySport.class);
    var batchIds=dependencyIds(j,c,normalized,"batch",TrainingBatch.class);
    var plans=c.financialStrategy().equals("FRESH_START")?List.<Long>of():dependencyIds(j,c,normalized,"plan",TrainingPlan.class);
    if(batchIds.size()>1||plans.size()>1)throw new IllegalArgumentException("Map one batch and membership per source row; additional sport enrollments are supported.");
    for(var id:batchIds)   {
      var b=em.find(TrainingBatch.class,id);
      if(!sportIds.contains(b.getSportId()))throw new IllegalArgumentException("Mapped batch must match an explicitly mapped sport.");
      if(!"ACTIVE".equals(b.getStatus()))throw new IllegalArgumentException("The mapped batch is not active.");
      var from=date(normalized,"enrollmentStartDate",c.cutoverDate());
      var assignments=em.createQuery("from AcademyEnrollment where academyId=:a and batchId=:b",AcademyEnrollment.class).setParameter("a",j.getAcademyId()).setParameter("b",id).getResultList();
      if(b.getCapacity()!=null&&EnrollmentRules.maximum(assignments,from,null)>=b.getCapacity())throw new IllegalArgumentException("Mapped batch is full. Capacity is checked again on execution.");
      if(normalized.containsKey("coach"))   {
        var coaches=em.createQuery("from AcademyStaff where academyId=:a and lower(name)=:n",AcademyStaff.class).setParameter("a",j.getAcademyId()).setParameter("n",normalized.get("coach").toLowerCase(Locale.ROOT)).getResultList();
        if(coaches.size()!=1||!b.getCoachIds().contains(coaches.get(0).getId()))throw new IllegalArgumentException("Coach mapping is ambiguous or differs from the batch roster. Resolve the batch assignment first.");
      }
    }
    if(normalized.containsKey("coach")&&batchIds.isEmpty())throw new IllegalArgumentException("Coach relationships come from a mapped batch; no separate student-to-coach relationship is created.");
    var request=admission(normalized,sportIds,c);
    if(target!=null)   {
      var old=students.get(jwt,target);
      request=new StudentAdmissionService.Admission(merge(old,request.student(),resolution),old.category(),old.guardianRelationship(),old.guardianConsentAt()!=null||request.guardianConsent(),List.of());
      if(action.equals("UPDATE"))   {
        var previous=new LinkedHashMap<String,Object>();
        var incoming=new LinkedHashMap<String,Object>();
        var oldFields=json.convertValue(old,new TypeReference<LinkedHashMap<String,Object>>()   {
        }
        );
        var newFields=json.convertValue(request.student(),new TypeReference<LinkedHashMap<String,Object>>()   {
        }
        );
        for(Object field:(List<?>)resolution.get("approvedFields"))   {
          previous.put(field.toString(),oldFields.get(field.toString()));
          incoming.put(field.toString(),newFields.get(field.toString()));
        }
        resolution.put("previousValues",previous);
        resolution.put("approvedValues",incoming);
        row.setResolution(encode(resolution));
      }
    }
    admissions.validate(request);
    if(!c.financialStrategy().equals("FRESH_START"))   {
      var balance=amount(normalized,"outstandingBalance");
      if(target!=null&&(balance.signum()>0||!plans.isEmpty()))throw new IllegalArgumentException("Financial migration into existing students needs separate reconciliation. Skip financial fields or choose Fresh Start.");
      if(!plans.isEmpty())   {
        var plan=em.find(TrainingPlan.class,plans.get(0));
        if(!sportIds.contains(plan.getSportId()))throw new IllegalArgumentException("Membership plan must match the selected sport.");
        if(!normalized.containsKey("startsOn")||!normalized.containsKey("endsOn")||date(normalized,"endsOn",null).isBefore(date(normalized,"startsOn",null)))throw new IllegalArgumentException("Legacy membership requires its real original start and expiry dates.");
        String status=normalized.getOrDefault("membershipStatus","ACTIVE");
        if(!Set.of("ACTIVE","EXPIRED","CANCELLED").contains(status)||status.equals("EXPIRED")&&!date(normalized,"endsOn",null).isBefore(LocalDate.now()))throw new IllegalArgumentException("Membership status and expiry must agree.");
      }
      else if(normalized.containsKey("endsOn")||normalized.containsKey("membershipFee"))throw new IllegalArgumentException("Map a membership plan before importing membership dates or fees.");
    }
    row.setStatus("READY");
  }
  private List<Long> dependencyIds(MigrationJob j,Configuration c,Map<String,String> normalized,String field,Class<?> type)   {
    String value=normalized.get(field);
    if(value==null||value.isBlank())return List.of();
    var result=new ArrayList<Long>();
    for(String label:value.split("[;|]"))   {
      String source=label.strip();
      Long id=c.dependencies()==null?null:c.dependencies().getOrDefault(field,Map.of()).get(source);
      String entity=type.getSimpleName();
      if(id==null)   {
        var matches=em.createQuery("select id from "+entity+" where academyId=:a and lower(name)=:n",Long.class).setParameter("a",j.getAcademyId()).setParameter("n",source.toLowerCase(Locale.ROOT)).getResultList();
        if(matches.size()==1)id=matches.get(0);
        else throw new IllegalArgumentException("Missing or ambiguous "+field+" mapping: "+source+". Map an existing record or create it through academy setup with explicit approval.");
      }
      Object target=em.find(type,id);
      Long academy=target instanceof AcademySport s?s.getAcademyId():target instanceof TrainingBatch b?b.getAcademyId():target instanceof TrainingPlan p?p.getAcademyId():null;
      if(!j.getAcademyId().equals(academy))throw new IllegalArgumentException("Dependency does not belong to this academy.");
      if(target instanceof AcademySport s&&(!s.isActive()||!s.isTraining()))throw new IllegalArgumentException("Select an active configured training sport.");
      result.add(id);
    }
    return result;
  }
  private StudentAdmissionService.Admission admission(Map<String,String> n,List<Long> sports,Configuration c)   {
    var r=new StudentContracts.Request(n.getOrDefault("firstName",""),n.getOrDefault("lastName",""),date(n,"dateOfBirth",null),n.get("gender"),n.get("email"),n.get("phone"),n.get("guardianName"),n.get("guardianPhone"),n.get("guardianEmail"),n.get("address"),n.get("emergencyContact"),n.get("notes"),sports,n.getOrDefault("status","ACTIVE"),null,null);
    return new StudentAdmissionService.Admission(r,n.getOrDefault("category","UNSPECIFIED"),n.get("guardianRelationship"),c.guardianAuthorizationConfirmed()||Set.of("true","yes","1").contains(n.getOrDefault("guardianConsent","").toLowerCase(Locale.ROOT)),List.of());
  }
  private StudentContracts.Request merge(StudentContracts.Response old,StudentContracts.Request incoming,Map<String,Object> resolution)   {
    var values=json.convertValue(old,new TypeReference<LinkedHashMap<String,Object>>()   {
    }
    );
    var proposed=json.convertValue(incoming,new TypeReference<LinkedHashMap<String,Object>>()   {
    }
    );
    if(resolution.get("approvedFields") instanceof List<?> fields)for(Object item:fields)   {
      String key=item.toString();
      if(!Set.of("firstName","lastName","dateOfBirth","gender","email","phone","guardianName","guardianPhone","guardianEmail","address","emergencyContact","notes","status").contains(key))throw new IllegalArgumentException("This field is immutable or requires its own business workflow: "+key);
      Object value=proposed.get(key);
      if(value!=null&&!value.toString().isBlank())values.put(key,value);
    }
    values.put("version",old.version());
    values.put("customerId",old.customerId());
    values.keySet().retainAll(proposed.keySet());
    return json.convertValue(values,StudentContracts.Request.class);
  }
  private LocalDate date(Map<String,String> values,String field,LocalDate fallback)   {
    try   {
      return values.containsKey(field)&&!values.get(field).isBlank()?LocalDate.parse(values.get(field)):fallback;
    }
    catch(Exception e)   {
      throw new IllegalArgumentException("Invalid "+field+"; use explicit source date formatting.");
    }
  }
  private BigDecimal amount(Map<String,String> values,String field)   {
    return StudentImportNormalizer.money(values.getOrDefault(field,"0"),"INR");
  }
  public Map<String,Object> approve(Jwt jwt,Long id,Approval request)   {
    var j=job(jwt,id);
    if(!Objects.equals(j.getVersion(),request.version())||!j.getStatus().equals("READY"))throw new ArenaOpsException(ErrorCode.MIGRATION_REVIEW_CHANGED);
    validate(jwt,id);
    long ready=count(j,"READY");
    long review=j.getTotalRecords()-ready-count(j,"IMPORTED")-count(j,"UPDATED")-count(j,"LINKED")-count(j,"SKIPPED");
    if(ready==0||review>0&&!request.allowPartial())invalid("Resolve all records or explicitly approve a partial import.");
    var rec=object(j.getReconciliation());
    BigDecimal proposed=new BigDecimal(rec.get("proposedOpeningBalance").toString());
    if(!j.getFinancialStrategy().equals("FRESH_START")&&(!request.financialReconciled()||request.expectedOpeningBalance()==null||proposed.compareTo(request.expectedOpeningBalance())!=0))invalid("Confirm the exact reconciled opening balance before approval.");
    var a=owner(jwt);
    j.setApprovedBy(a.user().getUsername());
    j.setApprovedSubject(jwt.getSubject());
    j.setStatus("APPROVED");
    j.setUpdatedAt(Instant.now());
    em.createQuery("update MigrationRow set status='PENDING' where jobId=:j and status='READY'").setParameter("j",id).executeUpdate();
    em.flush();
    return view(j);
  }
  public Map<String,Object> cancel(Jwt jwt,Long id)   {
    var j=job(jwt,id);
    j.setStatus("CANCELLED");
    j.setCompletedAt(Instant.now());
    em.flush();
    return view(j);
  }
  public Map<String,Object> retry(Jwt jwt,Long id)   {
    var j=job(jwt,id);
    editable(j);
    em.createQuery("update MigrationRow set status='VALIDATION_REQUIRED',error=null where jobId=:j and status='FAILED'").setParameter("j",id).executeUpdate();
    j.setStatus("VALIDATION_REQUIRED");
    j.setApprovedBy(null);
    j.setCompletedAt(null);
    em.flush();
    return view(j);
  }
  public List<MigrationMappingTemplate> templates(Jwt jwt)   {
    var a=owner(jwt);
    return em.createQuery("from MigrationMappingTemplate where academyId=:a order by id desc",MigrationMappingTemplate.class).setParameter("a",a.academyId()).setMaxResults(100).getResultList();
  }
  public MigrationMappingTemplate saveTemplate(Jwt jwt,Long id,String name)   {
    var j=job(jwt,id);
    if(name==null||name.isBlank()||name.length()>100)throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);
    var t=new MigrationMappingTemplate();
    t.setAcademyId(j.getAcademyId());
    t.setName(name.strip());
    t.setConfiguration(j.getConfiguration());
    t.setApprovedBy(owner(jwt).user().getUsername());
    em.persist(t);
    return t;
  }
  public Map<String,Object> dependencies(Jwt jwt,Long id)   {
    var j=job(jwt,id);
    var result=new LinkedHashMap<String,Object>();
    for(var item:Map.of("sport",AcademySport.class,"batch",TrainingBatch.class,"plan",TrainingPlan.class).entrySet())   {
      String field=item.getKey();
      var names=new TreeSet<String>();
      int offset=0;
      for(;;)   {
        var rows=em.createQuery("from MigrationRow where jobId=:j order by id",MigrationRow.class).setParameter("j",id).setFirstResult(offset).setMaxResults(100).getResultList();
        if(rows.isEmpty())break;
        for(var row:rows)   {
          var n=strings(row.getNormalizedData());
          if(n.containsKey(field))names.addAll(Arrays.stream(n.get(field).split("[;|]")).map(String::strip).toList());
        }
        offset+=rows.size();
      }
      result.put(field,Map.of("sourceValues",names,"available",em.createQuery("select id,name from "+item.getValue().getSimpleName()+" where academyId=:a order by name",Object[].class).setParameter("a",j.getAcademyId()).setMaxResults(500).getResultList().stream().map(x->Map.of("id",x[0],"name",x[1])).toList()));
    }
    return result;
  }
  public String report(Jwt jwt,Long id)   {
    var j=job(jwt,id);
    var out=new StringBuilder("Job ID,Source system,Cutover date,Financial strategy,Row,Status,ArenaOps record ID,Issue\r\n");
    int offset=0;
    for(;;)   {
      var rows=em.createQuery("from MigrationRow where jobId=:j order by rowNumber",MigrationRow.class).setParameter("j",id).setFirstResult(offset).setMaxResults(100).getResultList();
      if(rows.isEmpty())break;
      for(var row:rows)out.append(j.getId()).append(',').append(csv(j.getSourceSystem())).append(',').append(csv(Objects.toString(j.getCutoverDate(),""))).append(',').append(csv(j.getFinancialStrategy())).append(',').append(row.getRowNumber()).append(',').append(csv(row.getStatus())).append(',').append(row.getResultStudentId()==null?"":row.getResultStudentId()).append(',').append(csv(row.getError())).append("\r\n");
      offset+=rows.size();
    }
    return out.toString();
  }
  private String csv(String value)   {
    String safe=value==null?"":value;
    if(safe.matches("^[=+@\\-\\t\\r].*"))safe="'"+safe;
    return '"'+safe.replace("\"","\"\"")+'"';
  }
  // Durable processing checkpoints commit one complete student/dependency group per transaction.
  public record Pending(Long jobId,Long rowId)   {
  }
  public List<Pending> pending()   {
    return em.createQuery("select new com.arena.core.migration.StudentMigrationService$Pending(j.id,r.id) from MigrationJob j,MigrationRow r where r.jobId=j.id and j.status in ('APPROVED','PROCESSING') and r.status='PENDING' order by j.id,r.id",Pending.class).setMaxResults(10).getResultList();
  }
  private Jwt workerIdentity(MigrationJob j)   {
    return Jwt.withTokenValue("internal-migration-worker").header("alg","internal").subject(j.getApprovedSubject()).claim("preferred_username",j.getApprovedBy()).claim("realm_access",Map.of("roles",List.of("OWNER"))).build();
  }
  public void execute(Pending task)   {
    var hint=em.find(MigrationJob.class,task.jobId());
    if(hint==null)return;
    Jwt jwt=workerIdentity(hint);
    var j=job(jwt,task.jobId());
    if(!Set.of("APPROVED","PROCESSING").contains(j.getStatus()))return;
    var row=em.find(MigrationRow.class,task.rowId(),LockModeType.PESSIMISTIC_WRITE);
    if(row==null||!j.getId().equals(row.getJobId())||!row.getStatus().equals("PENDING"))return;
    j.setStatus("PROCESSING");
    var c=config(j);
    Long validatedVersion=row.getTargetVersion();
    validateRow(jwt,j,c,row);
    if(!row.getStatus().equals("READY")&&!row.getStatus().equals("SKIPPED"))throw new IllegalArgumentException("Row no longer passes validation.");
    if(validatedVersion!=null&&!validatedVersion.equals(row.getTargetVersion()))throw new IllegalArgumentException("Student changed since validation. Review proposed updates again.");
    if(row.getStatus().equals("SKIPPED"))   {
      finish(j);
      return;
    }
    var n=strings(row.getNormalizedData());
    var resolution=object(row.getResolution());
    Long id=row.getTargetStudentId();
    String result="LINKED";
    if(id==null)   {
      var sports=dependencyIds(j,c,n,"sport",AcademySport.class);
      id=admissions.admit(jwt,admission(n,sports,c),UUID.nameUUIDFromBytes((j.getSourceSystem()+":"+row.getRecordKey()).getBytes(java.nio.charset.StandardCharsets.UTF_8))).id();
      result="IMPORTED";
      var batchIds=dependencyIds(j,c,n,"batch",TrainingBatch.class);
      for(Long batch:batchIds)training.enroll(jwt,new TrainingOperationsContracts.Enroll(id,batch,date(n,"enrollmentStartDate",c.cutoverDate()),null,null));
      if(!c.financialStrategy().equals("FRESH_START"))   {
        var planIds=dependencyIds(j,c,n,"plan",TrainingPlan.class);
        legacy.apply(jwt,id,planIds.isEmpty()?null:planIds.get(0),date(n,"startsOn",null),date(n,"endsOn",null),n.getOrDefault("membershipStatus","ACTIVE"),n.containsKey("membershipFee")?amount(n,"membershipFee"):null,amount(n,"outstandingBalance"),c.cutoverDate(),j.getSourceSystem()+":"+row.getRecordKey());
      }
    }
    else if(Objects.toString(resolution.get("action"),"").equals("UPDATE"))   {
      var before=students.get(jwt,id);
      students.update(jwt,id,merge(before,admission(n,List.of(),c).student(),resolution));
      result="UPDATED";
    }
    var links=em.createQuery("from StudentSourceIdentity where academyId=:a and sourceSystem=:s and recordKey=:k",StudentSourceIdentity.class).setParameter("a",j.getAcademyId()).setParameter("s",j.getSourceSystem()).setParameter("k",row.getRecordKey()).getResultList();
    if(links.isEmpty())   {
      var link=new StudentSourceIdentity();
      link.setAcademyId(j.getAcademyId());
      link.setSourceSystem(j.getSourceSystem());
      link.setRecordKey(row.getRecordKey());
      link.setStudentId(id);
      link.setJobId(j.getId());
      link.setFingerprint(admissions.hash(new TreeMap<>(n)));
      em.persist(link);
    }
    row.setResultStudentId(id);
    row.setStatus(result);
    row.setError(null);
    j.setUpdatedAt(Instant.now());
    em.flush();
    finish(j);
  }
  private void finish(MigrationJob j)   {
    if(count(j,"PENDING")==0)   {
      long unresolved=count(j,"REVIEW")+count(j,"FAILED")+count(j,"VALIDATION_REQUIRED");
      j.setStatus(unresolved>0?"PARTIALLY_COMPLETED":"COMPLETED");
      j.setCompletedAt(Instant.now());
    }
  }
  public void failed(Pending task,Exception error)   {
    var j=em.find(MigrationJob.class,task.jobId(),LockModeType.PESSIMISTIC_WRITE);
    var row=em.find(MigrationRow.class,task.rowId(),LockModeType.PESSIMISTIC_WRITE);
    if(j==null||row==null||!row.getJobId().equals(j.getId())||!Set.of("APPROVED","PROCESSING").contains(j.getStatus())||!row.getStatus().equals("PENDING"))return;
    row.setStatus("FAILED");
    row.setError(safe(error));
    j.setUpdatedAt(Instant.now());
    em.flush();
    finish(j);
  }
  public void retention(int sourceDays,int stageDays) {
    var sourceBefore=Instant.now().minus(Duration.ofDays(Math.max(1,sourceDays)));
    var stageBefore=Instant.now().minus(Duration.ofDays(Math.max(Math.max(1,sourceDays),stageDays)));
    String eligible="from MigrationJob j where j.status not in ('APPROVED','PROCESSING') and coalesce(j.completedAt,j.updatedAt)<:sourceBefore and (j.sourceSchema<>'{}' or exists(select f.jobId from MigrationSourceFile f where f.jobId=j.id) or (coalesce(j.completedAt,j.updatedAt)<:stageBefore and exists(select r.id from MigrationRow r where r.jobId=j.id and (r.originalData<>'{}' or r.normalizedData<>'{}' or r.resolution<>'{}'))))";
    for(var j:em.createQuery(eligible,MigrationJob.class).setParameter("sourceBefore",sourceBefore).setParameter("stageBefore",stageBefore).setLockMode(LockModeType.PESSIMISTIC_WRITE).setMaxResults(100).getResultList()) {
      var file=em.find(MigrationSourceFile.class,j.getId());if(file!=null)em.remove(file);j.setSourceSchema("{}");
      var activity=j.getCompletedAt()==null?j.getUpdatedAt():j.getCompletedAt();
      if(activity.isBefore(stageBefore)) {
        em.createQuery("update MigrationRow set originalData='{}',normalizedData='{}',resolution='{}',error=null where jobId=:j").setParameter("j",j.getId()).executeUpdate();
        if(!Set.of("COMPLETED","PARTIALLY_COMPLETED","CANCELLED").contains(j.getStatus())){j.setStatus("CANCELLED");j.setCompletedAt(Instant.now());}
      }
    }
  }
}
