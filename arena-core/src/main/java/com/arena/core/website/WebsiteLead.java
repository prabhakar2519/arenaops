package com.arena.core.website;
import jakarta.persistence.*;import lombok.*;import java.time.Instant;
@Entity @Table(name="website_lead") @Getter @Setter @NoArgsConstructor
public class WebsiteLead {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Version private Long version;
 @Column(nullable=false,length=64,unique=true) private String fingerprint;
 @Column(nullable=false,columnDefinition="text") private String details;
 @Column(nullable=false,length=24) private String status="NEW";
 @Column(nullable=false,columnDefinition="text") private String notes="[]";
 @Column(nullable=false) private Instant createdAt=Instant.now();
 private Instant followUpAt;
 private Long customerId;
}
