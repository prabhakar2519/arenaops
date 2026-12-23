package com.arena.core.training;
import jakarta.persistence.*;
@Entity @Table(name="attendance_change") @lombok.Getter @lombok.Setter
public class AttendanceChange {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  private Long academyId;
  private Long sessionId;
  private Long batchId;
  private Long studentId;
  @Column(length=255) private String action;
  @Column(length=4000) private String previousStatus;
  @Column(length=4000) private String newStatus;
  @Column(length=1000) private String eligibility;
  @Column(length=1000) private String reason;
  @Column(length=255) private String actor;
  private java.time.Instant createdAt = java.time.Instant.now();
}
