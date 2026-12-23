package com.arena.core.migration;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="migration_mapping_template") public class MigrationMappingTemplate    {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  private Long academyId;
  private String name;
  @Column(columnDefinition="text") private String configuration;
  private String approvedBy;
  private java.time.Instant createdAt=java.time.Instant.now();
}
