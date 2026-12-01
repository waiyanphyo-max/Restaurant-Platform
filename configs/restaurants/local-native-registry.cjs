"use strict";

// Deliberately separate from the real registry and the fixed offline fixtures.
// A newly provisioned UUID gets a new disposable package identity; an existing
// installed package is never silently rebound to another local restaurant.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const ROOT = path.resolve(__dirname, "../..");
const WORK = path.join(ROOT, ".local-integration");
const PURPOSE = "UXI-14 disposable Android development";
const hash = data => createHash("sha256").update(data).digest("hex");

function localFile(filename) {
  const absolute = path.resolve(filename);
  if (!path.isAbsolute(filename) || !absolute.startsWith(WORK + path.sep) ||
      fs.realpathSync(absolute) !== absolute || !fs.statSync(absolute).isFile() || fs.statSync(absolute).size > 128 * 1024) {
    throw new Error("native local registry must be a regular file within .local-integration without symlinks");
  }
  return absolute;
}

function sourceRegistry() {
  const owner = JSON.parse(fs.readFileSync(localFile(path.join(WORK, "owner.json")), "utf8"));
  if (owner.project !== "restaurant-platform-uxi13b" || owner.root !== ROOT || owner.disposable !== true || owner.ready !== true) {
    throw new Error("native local registry requires the existing owned disposable local stack");
  }
  const bytes = fs.readFileSync(localFile(path.join(WORK, "guest-registry.json")));
  const input = JSON.parse(bytes);
  if (input.schemaVersion !== 1 || input.purpose !== "UXI-13B disposable local integration" ||
      !Array.isArray(input.tenants) || input.tenants.length !== 2 || input.tenants.some((tenant, index) =>
        tenant.fixture !== true || tenant.schemaVersion !== 1 ||
        !new RegExp(`^uxi13b-${index === 0 ? "a" : "b"}-[a-f0-9-]{36}$`).test(tenant.slug) ||
        tenant.guestDomains?.staging?.[0] !== `${tenant.slug}.localhost`)) {
    throw new Error("native local registry requires the current synthetic A/B Guest identities");
  }
  return { sha256: hash(bytes), tenants: input.tenants };
}

function assertDevelopment(env) {
  if (env.MOBILE_ENV !== "development" || env.NODE_ENV !== "development" || env.EXPO_NO_DOTENV !== "1" ||
      ["EAS_BUILD", "EAS_BUILD_PROFILE", "EAS_BUILD_PROJECT_ID", "EAS_BUILD_GIT_COMMIT_HASH", "MOBILE_EXPECTED_FINGERPRINT"]
        .some(name => Boolean(env[name]))) {
    throw new Error("native local registry is restricted to explicit dotenv-free local development without EAS/release inputs");
  }
  if (env.MOBILE_DEVELOPMENT_API_BASE_URL && !["http://127.0.0.1:8080", "http://10.0.2.2:8080"].includes(env.MOBILE_DEVELOPMENT_API_BASE_URL)) {
    throw new Error("native local registry permits only the existing loopback or Android emulator API on port 8080");
  }
}

function readLocalNativeConfigs(env, { fixtures, validate, unique, source = sourceRegistry }) {
  const filename = env.MOBILE_LOCAL_INTEGRATION_REGISTRY;
  if (!filename) {
    if (env.MOBILE_LOCAL_INTEGRATION_DIGEST) throw new Error("native local registry digest requires its registry file");
    return null;
  }
  assertDevelopment(env);
  const bytes = fs.readFileSync(localFile(filename));
  if (!/^[a-f0-9]{64}$/.test(env.MOBILE_LOCAL_INTEGRATION_DIGEST ?? "") || hash(bytes) !== env.MOBILE_LOCAL_INTEGRATION_DIGEST) {
    throw new Error("native local registry does not match MOBILE_LOCAL_INTEGRATION_DIGEST; resolve and review the current mapping");
  }
  const input = JSON.parse(bytes);
  if (input.schemaVersion !== 1 || input.purpose !== PURPOSE || Object.keys(input).some(key =>
    !["schemaVersion", "purpose", "sourceRegistrySha256", "tenants"].includes(key)) ||
    !Array.isArray(input.tenants) || input.tenants.length !== 2) {
    throw new Error("native local registry requires its exact disposable marker and two tenants");
  }
  const currentSource = source();
  if (input.sourceRegistrySha256 !== currentSource.sha256) throw new Error("native local registry is stale after local provisioning; resolve a new mapping");
  const configs = input.tenants.map((item, index) => {
    const current = currentSource.tenants[index];
    if (Object.keys(item).some(key => !["fixtureSlug", "restaurantId", "slug", "name", "palette"].includes(key)) ||
        item.fixtureSlug !== (index === 0 ? "restaurant-a" : "restaurant-b") ||
        item.restaurantId !== current.restaurantId || item.slug !== current.slug || item.name !== current.branding.displayName ||
        !item.palette || Object.keys(item.palette).some(key => !["primaryColor", "secondaryColor", "backgroundColor"].includes(key))) {
      throw new Error("native local registry must preserve the current persisted synthetic A/B mapping");
    }
    const fixture = fixtures.find(value => value.slug === item.fixtureSlug);
    const config = structuredClone(fixture);
    config.restaurantId = item.restaurantId;
    config.slug = item.slug;
    config.branding = { ...fixture.branding, displayName: item.name, ...item.palette };
    config.guestDomains = { staging: [`${item.slug}.staging.invalid`], production: [`${item.slug}.invalid`] };
    config.mobileProfiles.development = { apiBaseUrl: "http://127.0.0.1:8080", guestBaseUrl: `http://${item.slug}.localhost:3000` };
    for (const kind of ["operations", "customer"]) {
      const prefix = `dev.restaurantplatform.local.t${item.restaurantId.replaceAll("-", "")}.${kind}`;
      config.android[kind] = { ...fixture.android[kind], displayName: `Local ${index === 0 ? "A" : "B"} ${kind}`,
        developmentApplicationId: `${prefix}.dev`, stagingApplicationId: `${prefix}.reservedstaging`, productionApplicationId: `${prefix}.reservedproduction` };
      delete config.android[kind].eas;
    }
    return validate(config, config.slug, { allowFixture: true });
  });
  unique(configs);
  return configs;
}

module.exports = { PURPOSE, hash, localFile, sourceRegistry, assertDevelopment, readLocalNativeConfigs };
