"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("@expo/config-plugins");

const resourceName = "restaurant_network_security";

function networkSecurityXml(cleartextHosts, localAuth = null) {
  if (localAuth && (localAuth.host !== "127.0.0.1" || localAuth.origin !== "https://127.0.0.1:54431")) {
    throw new Error("Debug Auth trust is restricted to the exact local HTTPS endpoint");
  }
  const plainHosts = cleartextHosts.filter((host) => host !== localAuth?.host);
  const domain = (host) => `    <domain includeSubdomains="false">${host}</domain>`;
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    "<network-security-config>",
    '  <base-config cleartextTrafficPermitted="false" />',
    // A defined localhost policy also suppresses Android's implicit loopback allowance.
    ...(cleartextHosts.includes("localhost") ? [] : [
      '  <domain-config cleartextTrafficPermitted="false">', domain("localhost"), "  </domain-config>"
    ]),
    ...(plainHosts.length ? [
      '  <domain-config cleartextTrafficPermitted="true">', ...plainHosts.map(domain), "  </domain-config>"
    ] : []),
    // This XML and the public CA exist only in debug source sets. Scope trust to
    // loopback rather than adding a CA to every origin with debug-overrides.
    ...(localAuth ? [
      `  <domain-config cleartextTrafficPermitted="${cleartextHosts.includes(localAuth.host)}">`,
      domain(localAuth.host), "    <trust-anchors>",
      '      <certificates src="@raw/uxi14_auth_ca" />',
      "    </trust-anchors>", "  </domain-config>"
    ] : []),
    "</network-security-config>",
    ""
  ].join("\n");
}

module.exports = (config, { cleartextHosts, localAuth = null }) => {
  if (localAuth && config.extra?.mobileEnvironment !== "development") {
    throw new Error("Debug Auth certificate trust is development-only");
  }
  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$["android:networkSecurityConfig"] = `@xml/${resourceName}`;
    return mod;
  });
  return withDangerousMod(config, ["android", async (mod) => {
    const source = path.join(mod.modRequest.platformProjectRoot, "app", "src");
    const directory = path.join(source, "main", "res", "xml");
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, `${resourceName}.xml`), networkSecurityXml(cleartextHosts));
    // The Expo debug overlays otherwise replace the manifest setting with true.
    for (const variant of ["debug", "debugOptimized"]) {
      const resources = path.join(source, variant, "res");
      const debugXml = path.join(resources, "xml", `${resourceName}.xml`);
      await fs.mkdir(path.dirname(debugXml), { recursive: true });
      await fs.writeFile(debugXml, networkSecurityXml(cleartextHosts, localAuth));
      const publicCa = path.join(resources, "raw", "uxi14_auth_ca.crt");
      if (localAuth) {
        const crypto = require("node:crypto");
        const certificate = await fs.readFile(localAuth.caFile);
        if (crypto.createHash("sha256").update(certificate).digest("hex") !== localAuth.caSha256) {
          throw new Error("Local Auth CA changed after config review");
        }
        await fs.mkdir(path.dirname(publicCa), { recursive: true });
        await fs.writeFile(publicCa, certificate);
      } else {
        // Remove only this plugin's stale generated public resource on reuse.
        await fs.rm(publicCa, { force: true });
      }
      const manifest = path.join(source, variant, "AndroidManifest.xml");
      const original = await fs.readFile(manifest, "utf8").catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return "";
      });
      const updated = original.replace('android:usesCleartextTraffic="true"', 'android:usesCleartextTraffic="false"');
      if (updated !== original) await fs.writeFile(manifest, updated);
    }
    return mod;
  }]);
};
module.exports.networkSecurityXml = networkSecurityXml;
