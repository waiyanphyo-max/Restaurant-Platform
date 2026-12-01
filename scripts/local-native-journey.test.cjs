"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { assertSyntheticTenants, assertPendingCash, runNativeApiJourney } = require("./local-native-journey.cjs");

test("native journey refuses unrelated restaurants and non-loopback servers before requests", async () => {
  assert.throws(() => assertSyntheticTenants([{ id: "a", slug: "real-restaurant", name: "Real" }, { id: "b" }]));
  await assert.rejects(runNativeApiJourney({ apiOrigin: "https://hosted.example.test", tenants: [], accounts: {} }), /Local integration/);
  await assert.rejects(runNativeApiJourney({ apiOrigin: "http://127.0.0.1:8080", tenants: [], accounts: {} }), /local A\/B/);
});

test("cash acceptance refuses fulfilled orders with invented payment completion or timestamp", () => {
  const pending = { status: "READY", payments: [{ method: "CASH_ON_DELIVERY", status: "PENDING", paidAt: null }] };
  assert.doesNotThrow(() => assertPendingCash(pending));
  assert.throws(() => assertPendingCash({ ...pending, payments: [{ ...pending.payments[0], status: "PAID" }] }));
  assert.throws(() => assertPendingCash({ ...pending, payments: [{ ...pending.payments[0], paidAt: "2026-11-24T00:00:00Z" }] }));
  assert.throws(() => assertPendingCash({ payments: [] }));
});
