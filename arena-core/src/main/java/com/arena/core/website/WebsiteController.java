package com.arena.core.website;
import static com.arena.core.website.WebsiteContracts.*;
import jakarta.validation.Valid;import lombok.RequiredArgsConstructor;import org.springframework.web.bind.annotation.*;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.http.*;import io.swagger.v3.oas.annotations.Operation;
@RestController @RequiredArgsConstructor
public class WebsiteController {
 private final WebsiteService service;
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Read published product website",description="Anonymous. Effective published plain-text content only; never drafts, leads or tenant data. No-store prevents stale publications.")
 @GetMapping("/api/public/website") public ResponseEntity<Object> site(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.publicSite());}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Read effective subscription marketing catalogue",description="Anonymous, available plans only. Pro is coming soon. Commercial rules are not returned. Existing contractual subscription snapshots are untouched.")
 @GetMapping("/api/public/website/catalogue") public ResponseEntity<Object> catalogue(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.publicCatalogue());}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Calculate indicative subscription quote",description="Anonymous. Published effective rates, business/sport/facility dimensions, discounts and tax; never initiates payment or mutates existing subscription terms.")
 @PostMapping("/api/public/website/quote") public Object quote(@Valid @RequestBody QuoteRequest r){return service.quote(r);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Submit public business enquiry",description="Consent required; bounded plain-text fields, honeypot, BFF rate limiting and daily deduplication. Does not register users, send invitations or initiate payments.")
 @PostMapping("/api/public/website/leads") public Object lead(@Valid @RequestBody LeadRequest r){return service.submit(r);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="List website or subscription catalogue revisions",description="Platform administrator only; includes drafts and publication schedule. Maximum latest 100 revisions.")
 @GetMapping("/api/admin/website/revisions/{kind}") public Object history(@AuthenticationPrincipal Jwt jwt,@PathVariable String kind){return service.history(jwt,kind);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Create validated website or subscription catalogue draft",description="Platform administrator only. Immutable revision, plain text and safe asset URLs; no effect on current subscriptions or public content.")
 @PostMapping("/api/admin/website/revisions/{kind}") public Object draft(@AuthenticationPrincipal Jwt jwt,@PathVariable String kind,@Valid @RequestBody Draft r){return service.draft(jwt,kind,r);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Publish or schedule a draft",description="Platform administrator only. Version checked and locked. Effective time defaults to now; changes do not rewrite customer contract or invoice snapshots.")
 @PostMapping("/api/admin/website/revisions/{id}/publish") public Object publish(@AuthenticationPrincipal Jwt jwt,@PathVariable long id,@Valid @RequestBody Publication r){return service.publish(jwt,id,r);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Restore a published revision as a new publication",description="Platform administrator only. Reason required; append-only audit and historical publication preserved.")
 @PostMapping("/api/admin/website/revisions/{id}/restore") public Object restore(@AuthenticationPrincipal Jwt jwt,@PathVariable long id,@RequestBody java.util.Map<String,String> r){return service.rollback(jwt,id,r.get("reason"));}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="List product website leads",description="Platform administrator only. Paginated 50 per page, contains personal contact information; never publicly exposed.")
 @GetMapping("/api/admin/website/leads") public Object leads(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="") String search,@RequestParam(defaultValue="") String status){return service.leads(jwt,page,search,status);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Update lead follow-up and conversion evidence",description="Platform administrator only. Version checked; invitation/conversion must link an existing customer with matching contact email. Converted additionally requires an active owner. Reuse existing customer invitation flow.")
 @PatchMapping("/api/admin/website/leads/{id}") public Object update(@AuthenticationPrincipal Jwt jwt,@PathVariable long id,@Valid @RequestBody LeadUpdate r){return service.updateLead(jwt,id,r);}
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.CONFLICT,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @Operation(summary="Apply explicit closed/lost lead retention",description="Platform administrator only. Deletes only closed/lost leads older than specified 30–3650 days; customer, subscription and financial records remain intact. Audited.")
 @PostMapping("/api/admin/website/leads/retention") public Object retention(@AuthenticationPrincipal Jwt jwt,@RequestParam int days){return service.retain(jwt,days);}
}
