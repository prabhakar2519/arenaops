package com.arena.core.actions;
import org.springframework.web.bind.annotation.*;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import io.swagger.v3.oas.annotations.Operation;
@RestController @RequestMapping("/api/academy/actions") @lombok.RequiredArgsConstructor
public class ActionCentreController {
 private final ActionCentreService service;
 @Operation(summary="List permission-scoped business actions",description="Read-through of existing operation, approval, finance and assigned training conditions. Deterministic priorities and stable source identities; no new notification/workflow engine. Paginated filters never expose unauthorized financial/student records. Explicit source failures make pendingCount unavailable rather than falsely zero. History is bounded source evidence, not reconstructed events.")
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @GetMapping public ActionCentreContracts.Feed list(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="ALL") String priority,@RequestParam(defaultValue="ALL") String category,@RequestParam(defaultValue="ALL") String ownership,@RequestParam(defaultValue="PENDING") String lifecycle,@RequestParam(defaultValue="") String search,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="25") int size){return service.list(jwt,new ActionCentreContracts.Filter(priority,category,ownership,lifecycle,search,page,size));}
 @Operation(summary="Read current action context",description="Revalidates authenticated tenant, enabled capabilities and source permissions. Returns genuine history and supported commands. Existing business APIs perform all mutations and concurrency checks. Missing or already resolved source records may disappear; never marks financial or attendance obligations resolved on read.")
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND})
 @GetMapping("/detail") public ActionCentreContracts.Item detail(@AuthenticationPrincipal Jwt jwt,@RequestParam String id){return service.detail(jwt,id);}
}
