package com.arena.core.website;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
@Entity @Table(name="website_revision") @Getter @Setter @NoArgsConstructor
public class WebsiteRevision {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Version private Long version;
 @Column(nullable=false,length=12) private String kind;
 @Column(nullable=false,columnDefinition="text") private String content;
 @Column(nullable=false,length=12) private String status="DRAFT";
 private Instant effectiveAt;
 @Column(nullable=false) private Instant createdAt=Instant.now();
 @Column(nullable=false,length=255) private String actor;
 @Column(length=500) private String reason;
}
