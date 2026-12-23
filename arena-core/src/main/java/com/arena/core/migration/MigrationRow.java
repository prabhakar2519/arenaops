package com.arena.core.migration;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="migration_row") public class MigrationRow    {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  private Long academyId;
  private Long jobId;
  private int rowNumber;
  @Column(columnDefinition="text") private String originalData;
  @Column(columnDefinition="text") private String normalizedData="{}";
  @Column(columnDefinition="text") private String resolution="{}";
  private String status="VALIDATION_REQUIRED";
  @Column(length=2000) private String error;
  private String matchType;
  private Long targetStudentId;
  private Long targetVersion;
  private Long resultStudentId;
  private String recordKey;
}
