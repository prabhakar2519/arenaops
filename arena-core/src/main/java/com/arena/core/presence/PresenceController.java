package com.arena.core.presence;
import com.arena.core.documentation.DocumentedErrors;import com.arena.core.exception.ErrorCode;
import io.swagger.v3.oas.annotations.Operation;import jakarta.validation.Valid;import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;import org.springframework.http.*;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/academy/presence") @RequiredArgsConstructor
public class PresenceController {
 private final PresenceService service;
 public record Heartbeat(@NotBlank @Pattern(regexp="[A-Za-z0-9-]{8,64}") String clientId,Boolean visible){}
 public record Offline(@NotBlank @Pattern(regexp="[A-Za-z0-9-]{8,64}") String clientId){}
 @DocumentedErrors({ErrorCode.INVALID_REQUEST,ErrorCode.ACCESS_DENIED})
 @Operation(summary="Record presence heartbeat",description="Authenticated team member. Marks the caller's current device session active; identity and business are derived from the authenticated user, never from the request. clientId is an opaque per-tab/device identifier. Returns the configured heartbeat and expiry intervals.")
 @PostMapping("/heartbeat") public ResponseEntity<Object> heartbeat(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Heartbeat r){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.heartbeat(jwt,r.clientId(),!Boolean.FALSE.equals(r.visible())));}
 @DocumentedErrors({ErrorCode.INVALID_REQUEST,ErrorCode.ACCESS_DENIED})
 @Operation(summary="End presence for one device",description="Authenticated team member. Ends one device session (sign-out or page close). The user remains online while another valid device session exists.")
 @PostMapping("/offline") public ResponseEntity<Object> offline(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Offline r){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.offline(jwt,r.clientId()));}
 @DocumentedErrors({ErrorCode.ACCESS_DENIED})
 @Operation(summary="Read current team presence",description="Owner or manager. Current online, away and offline status with last-seen time for active staff, coaches and managers of the caller's business only. Independent of reporting filters. Presence is app connectivity, not attendance or productivity evidence.")
 @GetMapping public ResponseEntity<Object> team(@AuthenticationPrincipal Jwt jwt){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.team(jwt));}
}
