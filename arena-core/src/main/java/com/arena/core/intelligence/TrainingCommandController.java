package com.arena.core.intelligence;
import com.arena.core.documentation.DocumentedErrors;
import jakarta.validation.Valid;import java.time.LocalDate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/academy/training/intelligence") @lombok.RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name="Training command centre")
public class TrainingCommandController {
 private final TrainingCommandService service;
 @DocumentedErrors({com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND,com.arena.core.exception.ErrorCode.INVALID_REQUEST})
 @GetMapping("/context") @io.swagger.v3.oas.annotations.Operation(summary="Read authorized training intelligence context",description="Existing academy capability and granular operations permissions; coaches receive assigned training scope only. Financial access is independent.")
 public Object context(@AuthenticationPrincipal Jwt jwt){return service.context(jwt);}
 @DocumentedErrors({com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND,com.arena.core.exception.ErrorCode.INVALID_REQUEST})
 @GetMapping("/{section:overview|execution|students|coaches|capacity|attendance|retention|actions|financial}") @io.swagger.v3.oas.annotations.Operation(summary="Read an independent training intelligence section",description="Tenant and assignment scoped. Academy-local operational date and inclusive historical period, maximum 93 days plus an equal comparison period. Bounded detailed queues; source execution and attendance remain unchanged.")
 public Object section(@AuthenticationPrincipal Jwt jwt,@PathVariable String section,@RequestParam(required=false) Long sportId,@RequestParam(required=false) Long batchId,@RequestParam(required=false) Long coachId,@RequestParam(required=false) Long facilityId,@RequestParam(required=false) String level,@RequestParam(required=false) LocalDate date,@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="25") int size){return service.section(jwt,section,new TrainingIntelligenceQueries.Filter(sportId,batchId,coachId,facilityId,level,date,from,to,page,size));}
 @DocumentedErrors({com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND,com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.INVALID_STATE,com.arena.core.exception.ErrorCode.RECORD_CHANGED})
 @PostMapping("/actions/{id}") @io.swagger.v3.oas.annotations.Operation(summary="Update an authorized intelligence action",description="Current version, source scope and appropriate responsibility required. Objective source conditions are resolved by correction, not acknowledgement. Investigation resolution and snoozing require an outcome. Audit is mandatory.")
 public Object action(@AuthenticationPrincipal Jwt jwt,@PathVariable Long id,@RequestBody OperationalIntelligence.IntelligenceActionTransition request){return service.transition(jwt,id,request);}
 @DocumentedErrors({com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.RECORD_CHANGED})
 @PutMapping("/preferences") @io.swagger.v3.oas.annotations.Operation(summary="Save tenant-specific training widget preferences",description="Current user only, versioned. Mandatory overview and action access cannot be hidden. Stored preferences are revalidated against current permissions.")
 public Object preferences(@AuthenticationPrincipal Jwt jwt,@RequestBody TrainingCommandService.TrainingWidgetPreferences request){return service.savePreferences(jwt,request);}
 @DocumentedErrors({com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.RECORD_CHANGED})
 @PutMapping("/settings") @io.swagger.v3.oas.annotations.Operation(summary="Configure academy intelligence policies",description="Existing full operations authorization, current version and audit. Existing attendance late-start/overrun and dashboard confirmation/renewal settings remain authoritative.")
 public Object settings(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody TrainingIntelligenceSettings request){return service.saveSettings(jwt,request);}
}
