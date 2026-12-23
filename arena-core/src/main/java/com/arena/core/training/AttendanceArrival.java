package com.arena.core.training;
import jakarta.persistence.*;
@Entity @Table(name="attendance_arrival") @lombok.Getter @lombok.Setter
public class AttendanceArrival {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  private Long academyId;
  private Long studentId;
  private Long sessionId;
  private Long deviceId;
  @Column(length=255) private String eventId;
  @Column(length=255) private String fingerprint;
  @Column(length=255) private String method;
  @Column(length=255) private String direction;
  private boolean simulated = false;
  private java.time.Instant detectedAt;
  @Column(length=255) private String outcome;
  @Column(length=1000) private String warning;
  @Column(length=255) private String requestStatus;
  @Column(length=255) private String visitorName;
  @Column(length=255) private String visitorContact;
  @Column(length=255) private String resolvedBy;
  private java.time.Instant resolvedAt;
  private java.time.Instant createdAt = java.time.Instant.now();
}
