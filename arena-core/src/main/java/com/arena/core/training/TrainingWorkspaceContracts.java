package com.arena.core.training;
import com.arena.core.training.TrainingRequests.Weekly;
import jakarta.validation.Valid;import jakarta.validation.constraints.*;import java.time.*;import java.util.*;
public final class TrainingWorkspaceContracts {
 private TrainingWorkspaceContracts(){}
 public record Create(@NotNull @Valid TrainingRequests.Batch batch,@NotEmpty @Size(max=50) List<@Valid Weekly> schedules,@NotNull @Size(max=30) Set<@NotNull Long> coachIds,Long leadCoachId,@NotNull @Size(max=30) Set<@NotNull Long> facilityIds){}
 public record Change(@NotNull @Size(max=30) Set<@NotNull Long> coachIds,@NotNull @Size(max=30) Set<@NotNull Long> facilityIds,@NotBlank @Size(max=500) String reason){}
 public record Reason(@NotBlank @Size(max=500) String reason){}
 public record Retrospective(@NotBlank @Pattern(regexp="COMPLETED|PARTIAL|CANCELLED") String status, LocalDateTime actualStart,LocalDateTime actualEnd,@NotBlank @Size(max=500) String reason){}
 public record Wait(@NotNull Long studentId,@Size(max=500) String notes){}
 public record Admit(@NotNull LocalDate from,Long membershipId){}
 public record Temporary(@NotNull Long batchId,@NotNull LocalDate from,@NotNull LocalDate to,Long occurrenceId,@NotBlank @Size(max=500) String reason,Long sourceOccurrenceId){public Temporary(Long batchId,LocalDate from,LocalDate to,Long occurrenceId,String reason){this(batchId,from,to,occurrenceId,reason,null);}}
 public record Holiday(Long batchId,Long sportId,@NotNull LocalDate from,@NotNull LocalDate to,@NotBlank @Size(max=500) String reason){}
 public record Makeup(@NotNull LocalDate date,@NotNull LocalTime start,@NotNull LocalTime end,@NotNull @Valid Change assignments){}
 public record Compensation(@NotNull Long membershipId,@Min(1) @Max(30) int days,@NotBlank @Size(max=500) String reason){}
 public record Automation(@Min(7) @Max(180) int generationDays,@Min(0) @Max(120) int lateStartMinutes,@Min(1) @Max(240) int completionReminderMinutes,boolean capacityOverride,boolean additionalBatches,boolean waitingListNotices,@Min(0) @Max(30) int compensationExtensionDays){}
 public record Effective(@NotNull @Valid Create configuration,@NotNull LocalDate from,@NotBlank @Size(max=500) String reason){}
 public record Override(@NotNull Long studentId,@NotNull LocalDate from,Long membershipId,@AssertTrue boolean confirmed,@NotBlank @Size(max=500) String reason){}
 public record Block(@NotNull Long facilityId,@NotNull LocalDateTime start,@NotNull LocalDateTime end,@NotBlank @Size(max=200) String reason){}
 public record Bulk(@NotEmpty @Size(max=100) List<@NotNull Long> studentIds,@NotNull LocalDate from,LocalDate to){}
}
