package com.arena.core.training;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
@Entity @Table(name="BATCH_SCHEDULE") @Getter @Setter
public class BatchSchedule extends TrainingRecord {
 @ElementCollection(fetch=FetchType.EAGER) @CollectionTable(name="batch_schedule_coach",joinColumns=@JoinColumn(name="schedule_id")) @Column(name="staff_id") private java.util.Set<Long> coachIds=new java.util.HashSet<>();
 @ElementCollection(fetch=FetchType.EAGER) @CollectionTable(name="batch_schedule_facility",joinColumns=@JoinColumn(name="schedule_id")) @Column(name="facility_id") private java.util.Set<Long> facilityIds=new java.util.HashSet<>();
 private Long batchId;
 private int dayOfWeek;
 private java.time.LocalTime startTime;
 private java.time.LocalTime endTime;
 private java.time.LocalDate effectiveFrom;
 private java.time.LocalDate effectiveTo;
 private boolean active;
}
