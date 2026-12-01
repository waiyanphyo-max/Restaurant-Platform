"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { listDevelopmentFixtures, validateRestaurantConfig, validateRestaurantRegistry, getMobileBuildConfig } = require("../index.cjs");
const { PURPOSE, hash, readLocalNativeConfigs } = require("../local-native-registry.cjs");

function fixture(operation) {
  const root = path.resolve(__dirname, "../../../.local-integration");
  fs.mkdirSync(root, { recursive: true });
  const directory = fs.mkdtempSync(path.join(root, "native-registry-test-"));
  const filename = path.join(directory, "registry.json");
  const input = { schemaVersion: 1, purpose: PURPOSE, sourceRegistrySha256: "a".repeat(64), tenants: ["a", "b"].map((label, index) => ({
    fixtureSlug: `restaurant-${label}`, restaurantId: `11111111-1111-4111-8111-11111111111${index + 1}`,
    slug: `uxi13b-${label}-22222222-2222-4222-8222-222222222222`, name: `UXI-13B Restaurant ${label.toUpperCase()}`,
    palette: { primaryColor: "#9B2226", secondaryColor: "#F4EEDD", backgroundColor: "#FFFFFF" }
  })) };
  const save = () => { const bytes = JSON.stringify(input); fs.writeFileSync(filename, bytes); return hash(bytes); };
  const env = { MOBILE_ENV: "development", NODE_ENV: "development", EXPO_NO_DOTENV: "1", MOBILE_LOCAL_INTEGRATION_REGISTRY: filename,
    MOBILE_LOCAL_INTEGRATION_DIGEST: save() };
  const source = () => ({ sha256: "a".repeat(64), tenants: input.tenants.map(item => ({ ...item, branding: { displayName: item.name } })) });
  const options = { fixtures: listDevelopmentFixtures(), validate: validateRestaurantConfig, unique: validateRestaurantRegistry, source };
  try { operation({ input, env, save, read: () => readLocalNativeConfigs(env, options), options }); }
  finally { fs.unlinkSync(filename); fs.rmdirSync(directory); }
}

test("actual local UUIDs create separate disposable packages without rebinding fixed fixtures", () => fixture(({ input, read }) => {
  const originals = listDevelopmentFixtures();
  const configs = read();
  validateRestaurantRegistry([...originals, ...configs]);
  assert.deepEqual(configs.map(item => item.restaurantId), input.tenants.map(item => item.restaurantId));
  for (const [index, config] of configs.entries()) {
    for (const kind of ["operations", "customer"]) {
      assert.equal(config.android[kind].developmentApplicationId,
        `dev.restaurantplatform.local.t${input.tenants[index].restaurantId.replaceAll("-", "")}.${kind}.dev`);
      assert.notEqual(config.android[kind].developmentApplicationId, originals[index + 1].android[kind].developmentApplicationId);
      assert.equal(config.android[kind].eas, undefined);
    }
  }
  assert.deepEqual(listDevelopmentFixtures(), originals);
}));

test("local native mapping fails closed in staging/production/EAS and without dotenv isolation", () => fixture(({ env, read }) => {
  for (const [key, value] of [["MOBILE_ENV", "production"], ["MOBILE_ENV", "staging"], ["NODE_ENV", "production"],
    ["EXPO_NO_DOTENV", "0"], ["EAS_BUILD", "true"], ["EAS_BUILD_PROFILE", "development"], ["MOBILE_EXPECTED_FINGERPRINT", "sha256:any"]]) {
    const previous = env[key]; env[key] = value;
    assert.throws(read, /explicit dotenv-free local development/);
    if (previous === undefined) delete env[key]; else env[key] = previous;
  }
}));

test("local native mapping rejects stale, unacknowledged and foreign-identity inputs", () => fixture(({ env, input, save, read, options }) => {
  env.MOBILE_LOCAL_INTEGRATION_DIGEST = "0".repeat(64);
  assert.throws(read, /does not match/);
  env.MOBILE_LOCAL_INTEGRATION_DIGEST = save();
  options.source = () => ({ sha256: "b".repeat(64) });
  assert.throws(read, /stale/);
  options.source = () => ({ sha256: "a".repeat(64), tenants: [{ restaurantId: "foreign" }, {}] });
  assert.throws(read, /persisted synthetic A\/B mapping/);
  input.tenants[0].packageId = "com.real.production"; env.MOBILE_LOCAL_INTEGRATION_DIGEST = save();
  assert.throws(read, /persisted synthetic A\/B mapping/);
}));

test("ordinary mobile configs ignore the Guest override and reject orphan native digest", () => {
  assert.equal(getMobileBuildConfig("operations", { MOBILE_ENV: "development", RESTAURANT_SLUG: "restaurant-a" }).restaurant.restaurantId,
    "00000000-0000-4000-8000-000000000101");
  assert.throws(() => getMobileBuildConfig("operations", { MOBILE_ENV: "development", RESTAURANT_SLUG: "restaurant-a", MOBILE_LOCAL_INTEGRATION_DIGEST: "a".repeat(64) }), /requires its registry file/);
});
