package com.arena.core.training;
/** Vendor integrations normalize input before submitting it to authenticated /api/public/attendance/events.
 * Adapters must not select an academy or write attendance records.
 */
@FunctionalInterface
public interface AttendanceDeviceAdapter<T> {
 SmartAttendanceContracts.DeviceEvent normalize(T detection);
}
