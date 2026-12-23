package com.arena.core.training;
import static com.arena.core.training.SmartAttendanceContracts.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/public/attendance") @lombok.RequiredArgsConstructor
public class PublicAttendanceController {
 private final AttendanceService service;
 @io.swagger.v3.oas.annotations.Operation(summary="Scan a student credential at an attendance station",description="Requires restricted X-Arena-Device-Key. Academy derived from registered active station. Uses shared batch matching, eligibility and duplicate protection. Returns minimal feedback only.")
 @PostMapping("/station") public Object station(@RequestHeader("X-Arena-Device-Key") String secret,@Valid @RequestBody StationScan r){return service.station(r,secret);}

 @io.swagger.v3.oas.annotations.Operation(summary="Post smart attendance /check-in",description="Anonymous request returns a generic receipt only; staff must identify the student and verify presence.")
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.TOO_MANY_REQUESTS,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND,com.arena.core.exception.ErrorCode.CONFLICT})
 @PostMapping("/check-in") public Object checkin(@Valid @RequestBody PublicRequest r){return service.publicCheckin(r);}
 @io.swagger.v3.oas.annotations.Operation(summary="Post smart attendance /events",description="Authenticate using X-Arena-Device-Key. Academy is derived from the registered device. Physical events only; replay is idempotent and timestamp bounded. Hardware detections never confirm batch attendance.")
 @com.arena.core.documentation.DocumentedErrors({com.arena.core.exception.ErrorCode.TOO_MANY_REQUESTS,com.arena.core.exception.ErrorCode.ACCESS_DENIED,com.arena.core.exception.ErrorCode.INVALID_REQUEST,com.arena.core.exception.ErrorCode.RESOURCE_NOT_FOUND,com.arena.core.exception.ErrorCode.CONFLICT})
 @PostMapping("/events") public Result event(@RequestHeader("X-Arena-Device-Key") String secret,@Valid @RequestBody DeviceEvent r){return service.ingest(r,secret);}
}
