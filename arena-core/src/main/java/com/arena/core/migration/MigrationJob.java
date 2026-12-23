package com.arena.core.migration;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="migration_job") public class MigrationJob    {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  @Version private Long version;
  private Long academyId;
  private String requestKey;
  private String fileName;
  private String sourceType;
  private String sourceSystem;
  private String fileHash;
  @Column(columnDefinition="text") private String sourceSchema="{}";
  @Column(columnDefinition="text") private String configuration="{}";
  private String status="UPLOADED";
  private String requestedBy;
  private String approvedBy;
  private String approvedSubject;
  private java.time.Instant createdAt=java.time.Instant.now();
  private java.time.Instant updatedAt=java.time.Instant.now();
  private java.time.Instant completedAt;
  private int totalRecords;
  private java.time.LocalDate cutoverDate;
  private String financialStrategy="OPENING_BALANCES";
  private String existingStrategy="INSERT_ONLY";
  @Column(columnDefinition="text") private String reconciliation="{}";
}
