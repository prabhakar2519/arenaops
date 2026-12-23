package com.arena.core.migration;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="student_source_identity") public class StudentSourceIdentity    {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  private Long academyId;
  private String sourceSystem;
  @Column(length=160) private String recordKey;
  private Long studentId;
  private Long jobId;
  @Column(length=64) private String fingerprint;
  private java.time.Instant createdAt=java.time.Instant.now();
}
