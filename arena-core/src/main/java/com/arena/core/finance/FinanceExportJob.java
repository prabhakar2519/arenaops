package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="finance_export_job",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","requestKey"})) @lombok.Getter @lombok.Setter
public class FinanceExportJob {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long userId;
 @Column(length=80) private String requestKey;
 @Column(length=24) private String state;
 @Column(length=16) private String format;
 @Column(nullable=false,columnDefinition="text") private String request;
 @Column(columnDefinition="bytea") @com.fasterxml.jackson.annotation.JsonIgnore private byte[] content;
 private Long rows;
 @Column(length=255) private String fileName;
 @Column(length=500) private String message;
 private LocalDateTime periodFrom;private LocalDateTime periodTo;
 private LocalDateTime requestedAt;private LocalDateTime completedAt;private LocalDateTime expiresAt;
 @Version private Long version;
}
