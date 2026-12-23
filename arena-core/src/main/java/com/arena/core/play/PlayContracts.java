package com.arena.core.play;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import jakarta.validation.constraints.*;
public final class PlayContracts {
 private PlayContracts(){}
 public record Policy(@NotNull Long version,@Min(15) @Max(60) int slotMinutes,@Min(0) @Max(60) int graceMinutes,@NotBlank String overtimeMode,@Min(1) @Max(120) int blockMinutes,@NotNull LocalTime opensAt,@NotNull LocalTime closesAt){}
 public record Rule(Long facilityId,@NotBlank @Size(max=100) String name,@NotEmpty Set<Integer> weekdays,@NotNull LocalTime startsAt,@NotNull LocalTime endsAt,@NotNull @DecimalMin("0.01") @Digits(integer=10,fraction=2) BigDecimal hourlyRate){}
 public record Window(@NotNull LocalDateTime start,@NotNull LocalDateTime end){}
 public record Series(@NotNull Long sportId,Long facilityId,@NotBlank @Size(max=160) String customerName,@NotNull LocalDate startsOn,@NotNull LocalDate endsOn,@NotEmpty Set<Integer> weekdays,@NotNull LocalTime startsAt,@NotNull LocalTime endsAt,@NotBlank String allocation,Long customerId){public Series(Long sportId,Long facilityId,String customerName,LocalDate startsOn,LocalDate endsOn,Set<Integer> weekdays,LocalTime startsAt,LocalTime endsAt,String allocation){this(sportId,facilityId,customerName,startsOn,endsOn,weekdays,startsAt,endsAt,allocation,null);}}
 public record Member(@NotNull Long sportId,@NotBlank @Size(max=100) String planName,@NotBlank @Size(max=160) String customerName,Long customerId,@NotBlank @Pattern(regexp="CREDIT|FIXED_SLOT") String type,@NotNull LocalDate startsOn,@NotNull LocalDate endsOn,@NotNull @DecimalMin("0") @Digits(integer=10,fraction=2) BigDecimal price,@Min(0) @Max(1000000) int purchasedMinutes,@jakarta.validation.Valid Series slots){}
 public record Payment(@NotNull @DecimalMin("0.01") @Digits(integer=10,fraction=2) BigDecimal amount,@NotBlank String method){}
 public record Segment(LocalDateTime start,LocalDateTime end,BigDecimal hourlyRate,BigDecimal amount){}
 public record Price(BigDecimal amount,List<Segment> segments){}
 public record Rate(Long facilityId,Set<Integer> weekdays,LocalTime startsAt,LocalTime endsAt,BigDecimal hourlyRate){}
 public record Snapshot(BigDecimal defaultRate,List<Rate> rules){}
 public record Billing(BigDecimal bookedAmount,BigDecimal overtimeAmount,BigDecimal total,int graceMinutes,long overtimeMinutes){}
 public record CalendarBooking(Long id,Long facilityId,String playerName,String status,LocalDateTime reservedStart,LocalDateTime reservedEnd,LocalDateTime startedAt,LocalDateTime plannedEndAt,Long seriesId,Long membershipId,Long customerId,BigDecimal agreedAmount,Long trainingBatchId,String paymentStatus,BigDecimal requiredAdvance,BigDecimal paidAmount){}
 public record MemberView(PlayMembership membership,BigDecimal paidAmount,int availableMinutes,List<PlayCreditEntry> transactions,List<com.arena.core.sessions.AcademyRunningSession> usage){}
}
