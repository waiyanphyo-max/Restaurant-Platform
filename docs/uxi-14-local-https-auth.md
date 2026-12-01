# UXI-14 local Android Auth HTTPS

This development-only facade preserves the owned UXI-13B Supabase service and its
JWT issuer, signing keys and Spring JWKS validation. It listens exclusively on
`127.0.0.1:54431`, forwards only the reviewed public Auth routes to
`http://127.0.0.1:54321`, and requires the actual CLI publishable key. It does not
forward administrative routes, Storage, database APIs, caller-controlled hosts or
unreviewed redirect URLs. Existing password sign-in, user validation, token refresh
and local sign-out contracts remain unchanged. Email callback/provider acceptance
is a separate gate.

The existing Git OpenSSL executable creates a 14-day repository-local CA and a
7-day server certificate with the single IP SAN `127.0.0.1`. Private keys stay in
ignored `.local-integration/auth-https/`. No certificate is installed into Windows,
Android user trust, or system trust. Existing material is reused and verified;
expired, changed or incomplete certificate material fails closed. Preparation
does not overwrite certificates or keys. Review and archive expired task-owned
material before a separately intentional regeneration.

Run from the repository root after the existing local runner owns the disposable
workspace and `npm run local:infra` is healthy:

```powershell
node scripts/local-auth-https.cjs prepare
node scripts/local-auth-https.cjs check
# Keep this command running during native tests. Ctrl+C closes only its listener.
node scripts/local-auth-https.cjs start
```

`check` creates one confirmed synthetic `@example.test` identity in the exact local
provider, tests validated TLS password sign-in, a second SDK client's stored-session
restoration plus server `getUser`, refresh and local sign-out, and deletes only that
new identity. It also proves the ordinary system trust rejects the private CA.
It prints no user password, JWT, publishable key or privileged key. This is real
Auth transport integration; it does not establish Android SecureStore acceptance.

In the isolated development build environment, use these additional inputs. Read
the displayed public CA hash from `prepare`; do not copy a stale report hash.

```powershell
$env:NODE_ENV = 'development'
$env:EXPO_NO_DOTENV = '1'
$env:MOBILE_ENV = 'development'
$env:MOBILE_LOCAL_AUTH_HTTPS = 'true'
$env:MOBILE_LOCAL_AUTH_CA_SHA256 = '<current prepare caSha256>'
$env:EXPO_PUBLIC_SUPABASE_URL = 'https://127.0.0.1:54431'
# Supply only the owned CLI's actual public publishable key through the local
# Android runner. Never supply SERVICE_ROLE_KEY, SECRET_KEY or a database URL.
```

The local Android runner must copy **only** `ca.crt` into the isolated build's
`.local-integration/auth-https/ca.crt`. It must never copy `ca.key` or `server.key`.
The shared Expo config checks the exact origin, public CA hash, current short-lived
CA, development environment, dotenv isolation and absence of EAS/release settings.
Its review fingerprint binds the public CA hash and helper/plugin implementation.

The network-security plugin places the added trust and public certificate only in
Android `debug` and `debugOptimized` resources. The main/release resource contains
no additional CA. Within those debug resources, trust applies solely to
`127.0.0.1`, with no subdomains or user certificate store. Other destinations keep
ordinary certificate validation. A domain-scoped Android configuration applies
across ports; native Auth still requires the exact HTTPS origin, while explicit
development API HTTP uses its existing separate policy. No TLS verification is
disabled. This follows Android's documented
[domain-specific trust anchors and build resources](https://developer.android.com/privacy-and-security/security-config).

Use the authorized device's explicit serial when more than one device is present:

```powershell
adb -s <authorized-serial> reverse tcp:54431 tcp:54431
adb -s <authorized-serial> reverse tcp:8080 tcp:8080
adb -s <authorized-serial> reverse --list
```

Use `http://127.0.0.1:8080` as the explicitly selected development API origin with
ADB reverse. Spring stays bound to loopback. This requires no LAN server binding,
firewall exception, public tunnel, domain or machine-wide trust change. Metro's
existing debug transport additionally uses `tcp:8081` for Operations and
`tcp:8082` for Customer; reverse only the selected app's fixed port. Remove only the
specific mappings created for this test when finished. Keep the device unlocked
and operator-authorized; an unauthorized ADB entry is a blocker, not permission.

On the installed debug app, separately verify package/tenant/API identity, real
password sign-in, backend membership, force-stop/relaunch restoration,
background/foreground refresh and logout/relaunch cleanup. Record these as
installed-device results only after observation. Notification-disabled fixtures
cannot prove Firebase delivery. The reproducible transport evidence is in
[local-https-auth.json](qa/uxi-14/local-https-auth.json).

For a verified installed disposable package, the bounded diagnostic helper accepts
only its owned isolated build directory and explicit authorized serial:

```powershell
node scripts/local-android-smoke.cjs launch '<absolute-owned-build>' '<serial>'
node scripts/local-android-smoke.cjs capture '<absolute-owned-build>' '<serial>' signed-out
node scripts/local-android-smoke.cjs sign-in '<absolute-owned-build>' '<serial>' ownerA
node scripts/local-android-smoke.cjs capture '<absolute-owned-build>' '<serial>' after-sign-in
node scripts/local-android-smoke.cjs restart '<absolute-owned-build>' '<serial>'
node scripts/local-android-smoke.cjs capture '<absolute-owned-build>' '<serial>' restored
node scripts/local-android-smoke.cjs tap-label '<absolute-owned-build>' '<serial>' 'Sign out'
```

Select `customer` for Customer sign-in, or the explicit synthetic team fixture
`manager`, `staff` or `driver` for role tests. The helper reads only the existing
ignored `native-accounts.json`, checks the actual tenant binding and synthetic
email, and never prints or saves credential arguments. It submits the labelled
form; successful command execution alone is not sign-in or authorization evidence.
An absent, ambiguous or nonempty sign-in input fails closed.

Capture verifies the installed APK hash against the verified local build, the
Android debug `run-as` boundary and the sole resumed/focused package. It refuses
capture while password fields contain input. It retains only the app's XML nodes,
its screenshot, package memory diagnostics and bounded PID-filtered redacted logs
under the ignored owned build; its public JSON records exact evidence boundaries.
It never clears app data, reads another app's UI/logs, changes device settings or
infers delivery/payment/provider acceptance.
