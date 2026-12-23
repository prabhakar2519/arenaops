package com.arena.core.finance;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="finance_document",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","requestKey"})) @lombok.Getter @lombok.Setter
public class FinanceDocument {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;
 @Column(nullable=false,length=80) private String requestKey;
 @Column(nullable=false,length=64) private String fingerprint;
 @Column(nullable=false,length=24) private String kind;
 @Column(nullable=false,columnDefinition="text") private String snapshot;
 private String actor;
 private LocalDateTime issuedAt;
}
