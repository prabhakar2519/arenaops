package com.arena.core.migration;
import jakarta.persistence.*;
@lombok.Getter @lombok.Setter @Entity @Table(name="migration_source_file") public class MigrationSourceFile    {
  @Id private Long jobId;
  @Column(columnDefinition="bytea") private byte[] content;
}
