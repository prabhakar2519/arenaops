package com.arena.core.training;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "training_session")
@Getter
@Setter
public class TrainingSession {
 @jakarta.persistence.Transient private String batchName;
  @jakarta.persistence.ElementCollection(fetch=jakarta.persistence.FetchType.EAGER) @jakarta.persistence.CollectionTable(name="training_session_coach",joinColumns=@jakarta.persistence.JoinColumn(name="session_id")) @Column(name="staff_id") private java.util.Set<Long> coachIds=new java.util.HashSet<>();
  @jakarta.persistence.ElementCollection(fetch=jakarta.persistence.FetchType.EAGER) @jakarta.persistence.CollectionTable(name="training_session_facility",joinColumns=@jakarta.persistence.JoinColumn(name="session_id")) @Column(name="facility_id") private java.util.Set<Long> facilityIds=new java.util.HashSet<>();
  private Long replacesSessionId;
  @Column(length=24) private String executionOutcome;
  private Integer capacitySnapshot;
  private boolean assignmentSnapshot;
  private boolean assignmentException;
  @Column(length=500) private String changeReason;
  @Column(length=100) private String executionConfirmedBy;
  private LocalDateTime executionConfirmedAt;
  @Column(length=100) private String trainingStartedBy;
  @Column(length=100) private String trainingEndedBy;

  @Column(length=16) private String verificationPolicy;
  private LocalDateTime trainingStartedAt;
  private LocalDateTime trainingEndedAt;
  private LocalDateTime attendanceConfirmedAt;
  @Column(length=100) private String attendanceConfirmedBy;
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
  @Column(name = "academy_id", nullable = false) private Long academyId;
  @Column(name = "batch_id", nullable = false) private Long batchId;
  @Column(name = "session_date", nullable = false) private LocalDate sessionDate;
  @Column(name = "start_time", nullable = false) private LocalTime startTime;
  @Column(name = "end_time", nullable = false) private LocalTime endTime;
  @Column(nullable = false, length = 16) private String status = "SCHEDULED";
  @Column(name = "created_at", nullable = false) private LocalDateTime createdAt;
  @Column(name = "updated_at", nullable = false) private LocalDateTime updatedAt;
  @Column(name = "created_by", length = 100) private String createdBy;
  @Column(name = "updated_by", length = 100) private String updatedBy;

  @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
  @PreUpdate void onUpdate() { updatedAt = LocalDateTime.now(); }
}