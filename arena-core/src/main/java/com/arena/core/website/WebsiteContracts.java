package com.arena.core.website;
import jakarta.validation.constraints.*;import com.fasterxml.jackson.databind.JsonNode;import java.time.Instant;
public final class WebsiteContracts {
 private WebsiteContracts(){}
 public record Draft(@NotNull JsonNode content,@Size(max=500) String reason){}
 public record Publication(@NotNull Long version,Instant effectiveAt,@NotBlank @Size(max=500) String reason){}
 public record LeadRequest(@NotBlank @Size(max=100) String name,@NotBlank @Size(max=160) String business,
  @NotBlank @Email @Size(max=254) String email,@Size(max=30) String phone,@Size(max=160) String location,
  @NotBlank @Pattern(regexp="RECREATIONAL|ACADEMY|MIXED") String businessModel,
  @Size(max=120) String sports,@Min(0) @Max(10000) Integer facilities,
  @NotBlank @Pattern(regexp="GENERAL|DEMO|REGISTRATION|SALES|PRO") String enquiry,
  @Size(max=2000) String message,@Size(max=300) String source,@Size(max=300) String campaign,
  @AssertTrue boolean consent,@Size(max=100) String website){}
 public record LeadUpdate(@NotNull Long version,@NotBlank String status,@Size(max=2000) String note,Instant followUpAt,Long customerId){}
 public record QuoteRequest(@NotBlank String plan,@Pattern(regexp="MONTHLY|ANNUAL") String period,
  @Pattern(regexp="RECREATIONAL|ACADEMY|MIXED") String businessModel,@Min(1) @Max(100) int sports,@Min(0) @Max(10000) int facilities){}
}
