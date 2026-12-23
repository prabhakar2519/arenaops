package com.arena.core.dashboard;
import org.junit.jupiter.api.Test;import static org.junit.jupiter.api.Assertions.*;
class DashboardDisplayOptionsTest {
 @Test void compactIsTheDefaultAndObsoleteStoredValuesFallBackSafely(){
  assertEquals(new OwnerDashboardService.Display("COMPACT","TODAY",false),OwnerDashboardService.display((String)null));
  assertEquals(new OwnerDashboardService.Display("COMPACT","TODAY",false),OwnerDashboardService.display("mode=DENSE;period=FOREVER;details=maybe;legacy=1"));
 }
 @Test void personalOptionsRoundTrip(){
  var value=new OwnerDashboardService.Display("COMFORTABLE","MONTH",true);
  assertEquals(value,OwnerDashboardService.display(OwnerDashboardService.display(value)));
 }
}
