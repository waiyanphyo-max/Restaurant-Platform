"use strict";

// Real local-provider/Spring acceptance. This is never installed-Android evidence.
const assert = require("node:assert/strict");
const { createIdentity, signIn, jsonRequest, localOrigin } = require("./local-api-journey.cjs");
const { fetch, AbortSignal } = globalThis;

async function prepareNativeAccounts({ authOrigin, serviceRoleKey, anonKey, identities }) {
  localOrigin(authOrigin);
  const accounts = { ownerA: identities.ownerA, ownerB: identities.ownerB };
  for (const label of ["manager", "staff", "driver", "customer", "other-customer"]) {
    const identity = await createIdentity({ authOrigin, serviceRoleKey, label });
    identity.session = await signIn({ authOrigin, anonKey, email: identity.email, password: identity.password });
    accounts[label === "other-customer" ? "otherCustomer" : label] = identity;
  }
  return accounts;
}

function assertSyntheticTenants(tenants) {
  assert.equal(tenants?.length, 2, "Use the existing local A/B pair");
  assert.notEqual(tenants[0].id, tenants[1].id);
  for (const tenant of tenants) {
    assert.match(tenant.slug, /^uxi13b-[ab]-[0-9a-f-]{36}$/);
    assert.match(tenant.name, /^UXI-13B Restaurant [AB]$/);
    assert.match(tenant.id, /^[0-9a-f-]{36}$/);
  }
}

function assertPendingCash(order) {
  assert.equal(order.payments.length, 1);
  assert.equal(order.payments[0].method, "CASH_ON_DELIVERY");
  assert.equal(order.payments[0].status, "PENDING");
  assert.equal(order.payments[0].paidAt, null, "Fulfilment must not imply collected cash");
}

async function runNativeApiJourney({ apiOrigin, tenants, accounts }) {
  localOrigin(apiOrigin);
  assertSyntheticTenants(tenants);
  for (const account of Object.values(accounts)) assert.ok(account.email?.endsWith("@example.test") && account.session?.access_token);
  const checks = [];
  let requests = 0;
  const call = async (method, route, actor, body, status = 200, headers = {}) => {
    const result = await jsonRequest({ origin: apiOrigin, path: `/api/v1${route}`, method, body, status,
      headers: { ...(actor ? { Authorization: `Bearer ${actor.session.access_token}` } : {}), ...headers } });
    requests++;
    return result;
  };
  const pass = name => checks.push({ name, status: "PASS" });
  const a = tenants[0], b = tenants[1], base = `/restaurants/${a.id}`, customer = `/customer/restaurants/${a.id}`;
  const { ownerA: owner, ownerB, manager, staff, driver, customer: buyer, otherCustomer } = accounts;
  for (const [role, actor] of [["MANAGER", manager], ["STAFF", staff], ["DELIVERY_DRIVER", driver]]) {
    await call("POST", `${base}/members`, owner, { userId: actor.id, role }, 201);
    const membership = await call("GET", `${base}/membership`, actor);
    assert.equal(membership.role, role);
    assert.equal(membership.restaurantId, a.id);
  }
  await call("GET", `${base}/members`, manager, undefined, 403);
  await call("GET", `${base}/settings`, staff, undefined, 403);
  await call("GET", `${base}/products`, ownerB, undefined, 403);
  pass("actual-owner-manager-staff-driver-membership-and-team-denials");

  const updatedPrice = a.expectedTotal + 100;
  const variant = (await call("GET", `${base}/products/${a.productId}/variants`, owner)).find(item => item.id === a.variantId);
  assert.ok(variant);
  await call("PUT", `${base}/products/${a.productId}/variants/${a.variantId}`, owner,
    { name: variant.name, price: variant.price + 100, available: true });
  const branding = await call("GET", `/public${base}/branding`);
  await call("PUT", `${base}/branding`, owner, { expectedRevision: branding.revision,
    palette: { primaryColor: "#A51D22", secondaryColor: "#F4EEDD", backgroundColor: "#FFFFFF" } });
  const menu = await call("GET", `/public${base}/menu`);
  assert.equal(menu.restaurantId, a.id);
  assert.equal(menu.featuredProduct.productId, a.productId);
  assert.equal((await call("GET", `/public${base}/branding`)).palette.primaryColor, "#A51D22");
  await call("PUT", `${base}/featured-product`, manager, { productId: a.productId, expectedRevision: 1 }, 403);
  pass("owner-price-theme-and-featured-public-refresh-with-manager-denial");

  await call("PUT", `${base}/settings`, owner, { currency: a.currency, timezone: "Asia/Yangon", minimumOrder: 0,
    defaultDeliveryFee: 0, acceptsOrders: true, allowQrOrder: true, allowDelivery: true, allowTakeaway: true });
  const regions = await call("GET", "/locations/regions", buyer);
  const region = regions.find(region => /^Yangon(?: Region)?$/i.test(region.nameEn));
  assert.ok(region, "Use canonical seeded Yangon identity");
  const districts = await call("GET", `/locations/regions/${region.id}/districts`, buyer);
  let township;
  for (const district of districts) {
    township = (await call("GET", `/locations/districts/${district.id}/townships`, buyer)).find(item => /^Tamwe$/i.test(item.nameEn));
    if (township) break;
  }
  assert.ok(township, "Use canonical seeded Tamwe identity");
  const location = { regionId: region.id, districtId: township.districtId, townshipId: township.id };
  const zone = await call("POST", `${base}/delivery-zones`, owner, { name: "UXI-14 disposable delivery", deliveryFee: 1000,
    minimumOrder: 0, active: true, coverageCity: region.nameEn, coverageTownship: township.nameEn, ...location }, 201);
  await call("PATCH", `${base}/delivery-settings/default-driver`, owner, { driverUserId: driver.id });
  const address = await call("POST", "/customer/addresses", buyer, { label: "UXI-14 local only", recipientName: "Synthetic Customer",
    recipientPhone: "09900000001", houseNo: "14", street: "Synthetic street", city: region.nameEn, township: township.nameEn,
    makeDefault: true, ...location }, 201);
  const addresses = await call("GET", "/customer/addresses", buyer);
  assert.equal(addresses.length, 1);
  assert.equal(addresses[0].id, address.id);
  await call("PATCH", `/customer/addresses/${address.id}/default`, otherCustomer, undefined, 404);
  const items = [{ productId: a.productId, variantId: a.variantId, quantity: 1,
    modifiers: [{ modifierOptionId: a.modifierOptionId, quantity: 1 }] }];
  const savedQuote = await call("POST", `${customer}/orders/delivery/quote`, buyer,
    { addressId: address.id, recipientName: "Synthetic Customer", recipientPhone: "09900000001", items });
  assert.equal(savedQuote.destination.addressId, address.id);
  assert.equal(savedQuote.totalAmount, updatedPrice + 1000);
  const body = { temporaryDestination: { source: "MANUAL_TEXT", address: "14 Synthetic street", city: region.nameEn,
    township: township.nameEn, ...location }, recipientName: "Synthetic Customer", recipientPhone: "09900000001", items };
  const quote = await call("POST", `${customer}/orders/delivery/quote`, buyer, body);
  assert.equal(quote.totalAmount, updatedPrice + 1000);
  assert.equal(quote.destination.latitude, null);
  assert.equal(quote.destination.longitude, null);
  pass("canonical-saved-and-temporary-manual-address-quotes-without-gps");

  // Intentionally abandon the successful HTTP response body, then recover the original key.
  const response = await fetch(`${apiOrigin}/api/v1${customer}/orders/delivery/checkout`, { method: "POST", redirect: "error",
    signal: AbortSignal.timeout(30000), headers: { Authorization: `Bearer ${buyer.session.access_token}`,
      "Content-Type": "application/json", "Idempotency-Key": quote.idempotencyKey }, body: JSON.stringify({ ...body, confirmationToken: quote.confirmationToken }) });
  assert.equal(response.status, 201);
  await response.body?.cancel(); requests++;
  const key = { "Idempotency-Key": quote.idempotencyKey };
  const receipt = await call("GET", `${customer}/orders/delivery/checkout`, buyer, undefined, 200, key);
  const replay = await call("POST", `${customer}/orders/delivery/checkout`, buyer, { ...body, confirmationToken: quote.confirmationToken }, 201, key);
  assert.equal(replay.orderId, receipt.orderId);
  const orderPath = `${customer}/orders/${receipt.orderId}`;
  let order = await call("GET", orderPath, buyer);
  assert.equal(order.status, "PENDING"); assertPendingCash(order);
  const history = await call("GET", `${customer}/orders`, buyer);
  assert.equal(history.content.filter(item => item.id === receipt.orderId).length, 1);
  assert.equal(history.totalElements, 1, "Original-key recovery creates exactly one delivery order");
  await call("GET", orderPath, otherCustomer, undefined, 404);
  await call("GET", `/customer/restaurants/${b.id}/orders/${receipt.orderId}`, buyer, undefined, 404);
  assert.equal((await call("GET", "/customer/addresses", buyer)).length, 1, "Temporary checkout must not add an address");
  pass("real-checkout-response-discard-original-key-replay-one-order-and-tenant-isolation");

  const kitchen = `${base}/orders/${receipt.orderId}`;
  await call("POST", `${kitchen}/actions`, owner, { action: "ACCEPT", expectedStatus: "PENDING" });
  await call("POST", `${kitchen}/actions`, owner, { action: "COMPLETE", expectedStatus: "ACCEPTED" });
  order = await call("GET", orderPath, buyer);
  assert.equal(order.status, "READY"); assertPendingCash(order);
  let task = (await call("GET", `${base}/deliveries`, owner)).content.find(task => task.orderId === receipt.orderId);
  assert.ok(task); assert.equal(task.driverUserId, driver.id); assert.equal(task.status, "ASSIGNED");
  await call("GET", `${base}/deliveries/mine/${task.id}`, staff, undefined, 404);
  task = await call("PATCH", `${base}/deliveries/${task.id}/assign`, manager, { driverUserId: staff.id, expectedUpdatedAt: task.updatedAt });
  await call("GET", `${base}/deliveries/mine/${task.id}`, driver, undefined, 404);
  task = await call("PATCH", `${base}/deliveries/${task.id}/assign`, manager, { driverUserId: driver.id, expectedUpdatedAt: task.updatedAt });
  const assigned = await call("GET", `${base}/deliveries/mine/${task.id}`, driver);
  assert.equal(assigned.cashCollectionRequired, true);
  task = await call("PATCH", `${base}/deliveries/${task.id}/status`, driver, { status: "PICKED_UP", expectedUpdatedAt: task.updatedAt });
  order = await call("GET", orderPath, buyer);
  assert.equal(order.status, "OUT_FOR_DELIVERY"); assertPendingCash(order);
  const denied = await call("PATCH", `${base}/deliveries/${task.id}/status`, driver,
    { status: "DELIVERED", cashCollected: false, expectedUpdatedAt: task.updatedAt }, 409);
  assert.equal(denied.code, "CASH_COLLECTION_REQUIRED");
  order = await call("GET", orderPath, buyer); assertPendingCash(order);
  const beforeCash = await call("GET", `${base}/accounting/cashbook/transactions?search=${receipt.orderId}`, owner);
  assert.equal(beforeCash.items.length, 0);
  pass("kitchen-ready-distinct-from-pickup-assignment-privacy-and-cash-required");

  await call("PATCH", `${base}/deliveries/${task.id}/status`, driver,
    { status: "DELIVERED", cashCollected: true, expectedUpdatedAt: task.updatedAt, note: "UXI-14 disposable synthetic cash confirmation; no real money" });
  order = await call("GET", orderPath, buyer);
  assert.equal(order.status, "COMPLETED"); assert.equal(order.delivery.status, "DELIVERED");
  assert.equal(order.payments[0].status, "PAID"); assert.ok(order.payments[0].paidAt);
  const cash = await call("GET", `${base}/accounting/cashbook/transactions?search=${receipt.orderId}`, owner);
  assert.equal(cash.items.length, 1); assert.equal(cash.items[0].source, "SALE_RECEIPT");
  assert.equal(String(cash.items[0].signedAmount), String(receipt.totalAmount));
  assert.equal(cash.items[0].sourceId, receipt.orderId); assert.equal(cash.items[0].recordedBy, driver.id);
  await call("GET", `${base}/accounting/cashbook/transactions`, staff, undefined, 403);
  await call("GET", `${base}/accounting/cashbook/transactions`, ownerB, undefined, 403);
  pass("explicit-synthetic-cod-cash-exactly-one-actual-finance-event-and-denials");
  return { acceptanceClass: "REAL_LOCAL_PROVIDER_SPRING_API_ONLY", status: "PASS", httpRequests: requests, checks,
    tenantId: a.id, orderId: receipt.orderId, zoneId: zone.id, addressId: address.id,
    duplicateOrders: 0, actualSyntheticCashEvents: 1, installedAndroid: "NOT RUN",
    boundary: "Real disposable Auth/Spring/database actions; no installed app interactions or actual money movement" };
}

module.exports = { assertSyntheticTenants, assertPendingCash, prepareNativeAccounts, runNativeApiJourney };
