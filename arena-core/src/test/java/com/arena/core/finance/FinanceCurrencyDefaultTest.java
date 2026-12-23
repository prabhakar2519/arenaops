package com.arena.core.finance;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class FinanceCurrencyDefaultTest {
 @Test void businessWithoutSavedCurrencyUsesPlatformDefaultIncludingHistory(){
  assertEquals("INR",FinanceService.effectiveCurrency(null));assertTrue(FinanceService.effectiveLegacyConfirmed(null));
  var unsaved=new FinanceSettings();assertEquals("INR",FinanceService.effectiveCurrency(unsaved));assertTrue(FinanceService.effectiveLegacyConfirmed(unsaved));
 }
 @Test void savedCurrencyIsKeptAndItsHistoryStillNeedsExplicitConfirmation(){
  var saved=new FinanceSettings();saved.setCurrency("USD");
  assertEquals("USD",FinanceService.effectiveCurrency(saved));assertFalse(FinanceService.effectiveLegacyConfirmed(saved));
  saved.setLegacyCurrencyConfirmed(true);assertTrue(FinanceService.effectiveLegacyConfirmed(saved));
 }
}
