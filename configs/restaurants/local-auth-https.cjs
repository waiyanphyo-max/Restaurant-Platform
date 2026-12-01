"use strict";

// Public certificate input only. Private CA/server keys never enter Expo config.
const fs = require("node:fs");
const path = require("node:path");
const { createHash, X509Certificate } = require("node:crypto");

const LOCAL_AUTH_ORIGIN = "https://127.0.0.1:54431";
const CA_RELATIVE_PATH = ".local-integration/auth-https/ca.crt";

function localAuthHttpsInputs(env, environment, root = path.resolve(__dirname, "../..")) {
  const enabled = env.MOBILE_LOCAL_AUTH_HTTPS;
  const acknowledged = env.MOBILE_LOCAL_AUTH_CA_SHA256;
  if (!enabled && !acknowledged) return null;
  if (enabled !== "true" || environment !== "development" || env.NODE_ENV !== "development" ||
      env.EXPO_NO_DOTENV !== "1" || env.EAS_BUILD === "true" || env.EAS_BUILD_PROFILE ||
      env.MOBILE_EXPECTED_FINGERPRINT || env.EAS_BUILD_GIT_COMMIT_HASH) {
    throw new Error("Local Auth HTTPS trust requires explicit isolated development configuration; EAS/release selection is forbidden");
  }
  if (env.EXPO_PUBLIC_SUPABASE_URL !== LOCAL_AUTH_ORIGIN || !/^[a-f0-9]{64}$/.test(acknowledged || "")) {
    throw new Error("Local Auth HTTPS requires the exact loopback origin and acknowledged public CA SHA-256");
  }
  const caFile = path.resolve(root, CA_RELATIVE_PATH);
  if (fs.realpathSync(caFile) !== caFile || !fs.lstatSync(caFile).isFile()) {
    throw new Error("Local Auth CA must be a regular file in the isolated local workspace");
  }
  const certificate = fs.readFileSync(caFile);
  const sha256 = createHash("sha256").update(certificate).digest("hex");
  if (sha256 !== acknowledged || certificate.length > 8192 ||
      !/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/\r\n=]+-----END CERTIFICATE-----\r?\n?$/.test(certificate.toString("utf8"))) {
    throw new Error("Local Auth public CA changed or has invalid certificate input");
  }
  const ca = new X509Certificate(certificate);
  if (!ca.ca || !ca.verify(ca.publicKey) || !ca.subject.includes("CN=UXI14 Local Auth Development CA") ||
      Date.parse(ca.validFrom) > Date.now() || Date.parse(ca.validTo) <= Date.now() ||
      Date.parse(ca.validTo) - Date.parse(ca.validFrom) > 15 * 86400000) {
    throw new Error("Local Auth CA must be the current short-lived development CA");
  }
  return { origin: LOCAL_AUTH_ORIGIN, host: "127.0.0.1", caFile, caSha256: sha256 };
}

module.exports = { LOCAL_AUTH_ORIGIN, CA_RELATIVE_PATH, localAuthHttpsInputs };
