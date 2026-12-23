package com.arena.core.finance;
import jakarta.persistence.*;
@Entity @Table(name="finance_family_link",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","customerId"})) @lombok.Getter @lombok.Setter
public class FinanceFamilyLink {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;
 private Long customerId;
 private Long studentId;
 @Column(length=80) private String familyReference;
 @Column(length=160) private String label;
 private String linkedBy;
 private java.time.LocalDateTime linkedAt;
}
