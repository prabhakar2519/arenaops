package com.arena.core.training;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import com.arena.core.exception.ArenaOpsException;
class AttendanceServiceTest {
 @Test void credentialInputsNeverPrintSecrets(){assertFalse(new AttendanceContracts.Capture("private-qr",1L).toString().contains("private-qr"));assertFalse(new SmartAttendanceContracts.DeviceInput("D","Reader","NFC","","ENTRY",true,false,"private-device-secret").toString().contains("private-device-secret"));assertFalse(new SmartAttendanceContracts.Scan("private-qr",1L).toString().contains("private-qr"));}
 @Test void legacyUnauthenticatedHardwareCaptureCannotBypassDevicePipeline(){var s=new AttendanceService(null,null,null,null,null,null,null);assertThrows(ArenaOpsException.class,()->s.captureNfc(null,new AttendanceContracts.Capture("tag",1L)));}
}
