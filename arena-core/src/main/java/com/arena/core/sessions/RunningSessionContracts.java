package com.arena.core.sessions;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class RunningSessionContracts {
  public static String playerLabel(String value){if(value==null)return null;return value.codePointCount(0,value.length())<=160?value:value.substring(0,value.offsetByCodePoints(0,160));}

  private RunningSessionContracts() {}
  public record Start(@NotNull @Positive Long facilityId, @Size(max = 160) String playerName, LocalDateTime plannedEndAt, @Size(max=40) String mobile, Long membershipId, @Positive @jakarta.validation.constraints.Max(1440) Integer durationMinutes,Long customerId,@Size(max=500) String creditApprovalReason) {
    public Start(Long f,String p,LocalDateTime e,String m,Long member,Integer duration){this(f,p,e,m,member,duration,null,null);}
    public Start(Long f,String p,LocalDateTime e,String m,Long member){this(f,p,e,m,member,null);}
    public Start(Long facilityId,String playerName,LocalDateTime plannedEndAt,String mobile){this(facilityId,playerName,plannedEndAt,mobile,null,null);}
    public Start(Long facilityId,String playerName,LocalDateTime plannedEndAt){this(facilityId,playerName,plannedEndAt,null,null,null);}
    @Override public String toString(){return "Start[facilityId="+facilityId+",customerDetails=redacted]";}
    public Start(Long facilityId, String playerName) { this(facilityId, playerName, null, null,null,null); }
  }
  public record Reserve(@NotNull @Positive Long facilityId, @Size(max = 160) String playerName,
      @NotNull LocalDateTime reservedStart, @NotNull LocalDateTime reservedEnd,Long membershipId,Long customerId,BigDecimal quotedAmount) {
    public Reserve(Long f,String p,LocalDateTime start,LocalDateTime end,Long member,Long customer){this(f,p,start,end,member,customer,null);}
    public Reserve(Long f,String p,LocalDateTime start,LocalDateTime end,Long member){this(f,p,start,end,member,null);}
    public Reserve(Long facilityId,String playerName,LocalDateTime reservedStart,LocalDateTime reservedEnd){this(facilityId,playerName,reservedStart,reservedEnd,null,null);}
  }
  public record Stop(@DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal paidAmount,
      @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal discountAmount,
      @Positive Integer manualDurationMinutes, boolean quickStop, boolean markUnsettled,
      @NotNull @jakarta.validation.constraints.Pattern(regexp="[A-Za-z0-9_-]{43}") String quoteToken,@Size(max=500)String discountReason,@jakarta.validation.constraints.Pattern(regexp="CASH|UPI|CARD|BANK_TRANSFER|OTHER") String method,@Size(max=120) String reference) {
    public Stop(BigDecimal paidAmount,BigDecimal discountAmount,Integer manualDurationMinutes,boolean quickStop,boolean markUnsettled,String quoteToken,String discountReason){this(paidAmount,discountAmount,manualDurationMinutes,quickStop,markUnsettled,quoteToken,discountReason,null,null);}
    public Stop(BigDecimal paidAmount,BigDecimal discountAmount,Integer manualDurationMinutes,boolean quickStop,boolean markUnsettled){this(paidAmount,discountAmount,manualDurationMinutes,quickStop,markUnsettled,null,null);}
  }
  public record LongRunningDecision(boolean approve) {}
  public record SessionView(Long id, Long facilityId, String facilityCode, String facilityName, Long sportId,
      String sport, String facilityType, String status, LocalDateTime startedAt, LocalDateTime endedAt,
    LocalDateTime stoppedAt, LocalDateTime pausedAt, Long durationSeconds, Long totalPausedSeconds, BigDecimal ratePerHour,
      BigDecimal currentAmount, BigDecimal totalAmount, BigDecimal paidAmount, BigDecimal outstandingAmount,
      String paymentStatus, String playerName, String startedBy, String stoppedBy, String stopType,
      LocalDateTime reservedStart, LocalDateTime reservedEnd, LocalDateTime plannedEndAt,BigDecimal originalAmount,BigDecimal approvedDiscount,BigDecimal requestedDiscount,String discountStatus,String discountReason,Long discountRequestId,String financialStatus,boolean financialVisible,String catalogueCode,String playerMobile,boolean longRunningApprovalRequired,LocalDateTime longRunningDeadlineAt,String sessionType,BigDecimal agreedAmount,String surfaceType,Long seriesId,Long membershipId,com.arena.core.play.PlayContracts.Billing billing) {}
  public record FacilityOption(Long id, Long sportId, String sport, String sportName, String code, String name,
      String facilityType, boolean active, BigDecimal hourlyRate, BigDecimal frameRate, boolean configured, boolean available,String surfaceType) {}
  public record FacilitySummary(Long sportId, String sport, String sportName, long activeFacilities,
      long occupiedFacilities, long availableFacilities) {}
  public record DailyCollection(Long sportId, String sport, String sportName, BigDecimal charged,
      BigDecimal collected, BigDecimal pending) {}
  public record Dashboard(java.util.List<SessionView> running, java.util.List<SessionView> recent,
      java.util.List<FacilityOption> facilities, BigDecimal currentCharges, BigDecimal chargesToday,
      BigDecimal collectedToday, BigDecimal outstandingToday, java.util.List<FacilitySummary> facilitySummary,
      java.util.List<DailyCollection> collectionsBySport, java.util.List<SessionView> reserved,
      java.util.List<SessionView> unsettled) {}
}