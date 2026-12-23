package com.arena.core.publicclub;
import jakarta.persistence.*;import java.time.Instant;import lombok.Getter;import lombok.Setter;
@Entity @Table(name="club_customer",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","identityKey"})) @Getter @Setter
public class ClubCustomer {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY)private Long id;
 @Column(nullable=false)private Long academyId;
 @com.fasterxml.jackson.annotation.JsonIgnore @Column(nullable=false,length=64)private String identityKey;
 @Column(length=255)private String name;
 @Column(length=50)private String mobile;
 @Column(nullable=false,length=16)private String verification="UNVERIFIED";
 @Column(nullable=false)private Instant createdAt;
 @Column(nullable=false)private Instant updatedAt;

 private java.time.LocalDate dateOfBirth;
 @Column(length=255) private String email;
 @Column(length=30) private String gender;
 @Column(length=1000) private String address;
 @Column(length=100) private String emergencyContact;
 @Column(length=160) private String guardianName;
 @Column(length=50) private String guardianPhone;
 @Column(length=255) private String guardianEmail;
 private Instant deletedAt;
}
