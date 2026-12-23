package com.arena.core.training;
import jakarta.validation.constraints.*;
import java.time.*;import java.math.BigDecimal;import java.util.*;
public final class TrainingAcademyContracts {
 private TrainingAcademyContracts(){}
 public record Plan(Long version,@NotNull Long sportId,@NotBlank @Size(max=160) String name,@NotNull @DecimalMin("0") @Digits(integer=10,fraction=2) BigDecimal price,@Min(1) @Max(3660) int validityDays,@Min(1) @Max(7) Integer sessionsPerWeek,@Min(5) @Max(480) Integer sessionMinutes,@Size(max=2000) String description,boolean active,
  @Pattern(regexp="DURATION|SESSION") String planKind,@Min(1) @Max(36) Integer durationMonths,@Min(1) @Max(1000) Integer sessionCredits,
  @Pattern(regexp="ROLLING|CALENDAR") String billingMode,@Pattern(regexp="SPORT|LEVEL|BATCH") String eligibilityScope,@Size(max=100) String trainingLevel,
  @Size(max=50) Set<@NotNull Long> eligibleBatchIds,@DecimalMin("0") @Digits(integer=10,fraction=2) BigDecimal admissionFee,@DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=2) BigDecimal activationPercent,@Pattern(regexp="CONFIRMED_PARTICIPATION|CONFIRMED_PRESENT") String deductionMode,@Pattern(regexp="MONTHS|DAYS") String validityUnit){
  // Preserve the original request constructor and monthly default for existing callers.
  public Plan(Long version,Long sportId,String name,BigDecimal price,int validityDays,Integer sessionsPerWeek,Integer sessionMinutes,String description,boolean active,String planKind,Integer durationMonths,Integer sessionCredits,String billingMode,String eligibilityScope,String trainingLevel,Set<Long> eligibleBatchIds,BigDecimal admissionFee,BigDecimal activationPercent,String deductionMode){this(version,sportId,name,price,validityDays,sessionsPerWeek,sessionMinutes,description,active,planKind,durationMonths,sessionCredits,billingMode,eligibilityScope,trainingLevel,eligibleBatchIds,admissionFee,activationPercent,deductionMode,null);}
  public Plan(Long version,Long sportId,String name,BigDecimal price,int validityDays,int sessionsPerWeek,int sessionMinutes,String description,boolean active){this(version,sportId,name,price,validityDays,sessionsPerWeek,sessionMinutes,description,active,null,null,null,null,null,null,null,null,null,null);}
 }
 public record Assignment(@NotNull Long studentId,@NotNull Long planId,@NotNull LocalDate startsOn,Long planVersion,Long renewalOf){public Assignment(Long studentId,Long planId,LocalDate startsOn){this(studentId,planId,startsOn,null,null);}}
 public record Activation(@NotNull Long version,@NotBlank @Size(max=500) String reason){}
 public record Coach(Long version,@Min(0) @Max(80) int experienceYears,@Size(max=2000) String qualifications,@Size(max=2000) String expertise,@NotNull @Size(max=100) Set<@NotNull Long> sportIds,boolean active){}
 public record Facilities(@NotNull Long version,@NotNull @Size(max=30) Set<@NotNull Long> facilityIds,@NotNull LocalDate from){}
 public record MembershipOption(Long id,Long sportId,String planName,LocalDate startsOn,LocalDate endsOn,String status){}
 public record Transfer(@NotNull Long batchId,@NotNull LocalDate from,@Size(max=500) String reason){public Transfer(Long batchId,LocalDate from){this(batchId,from,null);}}
}
