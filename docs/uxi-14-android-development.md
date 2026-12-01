# UXI-14 local Android development

Use the existing `local:preflight`, `local:infra` and `local:up` runner. No separate
database or migration system is introduced. The following commands operate only
on its disposable synthetic A/B records. They preserve both existing native
projects, which currently contain San Thaw Tar development package identities.

For a **new** disposable native acceptance run, the existing runner has an explicit
synthetic-fixture extension:

```powershell
npm run local:up -- --native-fixtures
```

It first executes the existing Auth/Admin/Guest/QR journey, then uses the same
actual A/B pair for real Spring delivery, original-key recovery, assigned-driver
privacy and explicit synthetic COD/cashbook checks. No real money moves. It keeps
only synthetic local device sign-in inputs in ignored
`.local-integration/native-accounts.json`; never paste that file into evidence or
embed its contents in an app. Without the flag, the original runner behavior is
unchanged. A successful API journey is separate from installed-app acceptance.

For the current persisted UXI-14 session, continue the existing owned runtime.
Do not run `local:up` again: it provisions a new pair and invalidates the reviewed
native UUID mapping. The exact continuation checkpoint is in
[the release-candidate report](uxi-14-local-release-candidate.md). Retain its
ignored accounts, registries, database volumes, APKs and attempt logs.

The local Android helper uses notification-disabled **development fixtures**.
These builds cannot establish notification/provider acceptance. Ordinary
`verify:frontend` and Firebase verification continue to fail on a missing matching
client. Register/download approved clients separately; never fabricate their JSON
or change an existing package to match another client.

For the ordinary starter verification gate, an authorized Firebase project owner
must open **Project settings → General → Your apps → Add app → Android**, select
or register the exact unchanged packages
`dev.restaurantplatform.starter.operations.staging.dev` and
`dev.restaurantplatform.starter.customer.staging.dev`, and download each real
Android `google-services.json`. Put each downloaded file in an ignored location
and set its app's `OPERATIONS_GOOGLE_SERVICES_FILE` or
`CUSTOMER_GOOGLE_SERVICES_FILE` relative to that app workspace. Set
`MOBILE_FIREBASE_PROJECT_ID` to that same approved project's actual ID. Rerun
each ordinary `build:starter` and then normal `verify:frontend`. Distinct client
app IDs must share the intended project/sender and match the exact selected
Android package. Do not edit a JSON package field or reuse an unrelated client.
The new disposable native packages reported by `bind` would each require their
own approved matching development client before a later notification-enabled
device test; starter-client success would not establish that acceptance.

While `local:up` is healthy, generate and inspect the current actual mapping:

```powershell
node scripts/local-android.cjs bind
```

The result provides the absolute registry path, SHA-256, actual synthetic UUIDs,
slugs, palettes and new disposable package identities. Use those exact returned
values below; the placeholders are deliberate. A fresh local provisioning run
requires a new mapping. The original fixed A/B fixtures stay unchanged. No
existing installed package is rebound to a new restaurant.

Configure only the current process with the local HTTPS Auth helper's **public**
development inputs. Its repo-local CA is trusted only by the exact local Auth
host in the Android debug source set. Never copy its private keys into an app or
change Windows/device certificate trust. Existing Spring issuer/JWKS stays intact.

```powershell
$env:MOBILE_LOCAL_AUTH_HTTPS = 'true'
$env:MOBILE_LOCAL_AUTH_CA_SHA256 = '<actual public CA digest>'
$env:EXPO_PUBLIC_SUPABASE_URL = 'https://127.0.0.1:54431'
$env:EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = '<actual local CLI publishable key>'
node scripts/local-android.cjs resolve '<absolute registry.json>' '<registry sha256>' '<actual slug>' operations --notifications-disabled
node scripts/local-android.cjs prepare '<absolute registry.json>' '<registry sha256>' '<actual slug>' operations --notifications-disabled
node scripts/local-android.cjs build '<returned absolute isolated directory>'
```

Repeat `resolve`, `prepare`, `build` for Customer and for B as required. Preparation
uses the locked Expo template already in `node_modules`, `--no-install` and a new
ignored `.local-integration/android/<app>-<random>` directory. It copies shared
sources while excluding active native directories, `.env`, provider JSON and
signing files. Root and app-workspace dependency junctions reuse the existing
locked installation, including workspace-scoped `expo-router`. Generation never
uses `--clean` in the active tree. On Windows, a local prebuild-only Node preload
normalizes SDK 58's generated absolute Android Java/Kotlin globs to slash syntax
before tinyglobby evaluates them. This preserves package refactoring and prevents
the reproduced stall without editing installed dependencies. Gradle runs
only `:app:assembleDebug`, offline by default, with two workers. When the existing
SDK is complete but normal Gradle/Maven/Google build dependencies are uncached,
`build '<directory>' --resolve-build-dependencies` permits ordinary dependency
resolution and records a separate log. This never creates a cloud build. Missing
system images or virtualization settings still require operator action; no
production signing is used.

After inspecting the authorized target's `ro.product.cpu.abilist`, an optional
`--abi=arm64-v8a` (or `armeabi-v7a`, `x86`, `x86_64`) limits the debug artifact to
that supported architecture. Record the selected ABI with the build evidence;
success on one architecture establishes no acceptance for another.

An interrupted or timed-out build can resume with `build '<same owned directory>'
--resume --abi=arm64-v8a`. It validates the current binding and fingerprint,
retains every earlier log, reuses existing Gradle outputs and writes a new resume
log. It never runs `clean` or generates over an active native project. A completed
verified build does not need a resume. Cold compilation has a bounded one-hour
command limit; record a timeout separately from a compiler failure.

The generated APK must pass the existing artifact verifier's package, version,
label, scheme, fingerprint and embedded tenant/origin checks. The debug asset
`app.config` is the same public configuration snapshot; a development client
still needs Metro to execute JavaScript. A verified debug APK is a build result,
not installed UI/Auth acceptance. Preserve ignored `prebuild.log`, `build.log`
and `build-result.json` for diagnosis; the helper never resets data or deletes
an earlier build attempt.

The retained UXI-14 [build ledger](qa/uxi-14/android-builds.json) contains four
verified arm64 debug APKs for the same actual A/B pair, their SHA-256 values,
fingerprints, paths and build logs. Earlier failed preparations are retained in
that ledger. [Preservation evidence](qa/uxi-14/android-source-preservation.json)
confirms all 80 snapshotted original active native inputs stayed byte-identical.
These are build results; installed acceptance and provider readiness remain
separate. Reuse the existing owned runtime and mapping when resuming those APKs;
a fresh provisioning run creates different identities and requires new bindings
and packages.

Start Metro in a separate terminal with that directory's exact public
`build-inputs.json` environment:

```powershell
node scripts/local-android.cjs metro '<absolute isolated directory>'
```

This serves only loopback with `--dev-client --localhost --max-workers 2`:
Operations uses port **8081** and Customer uses **8082**. The ports are fixed by
app kind, so both A applications can run concurrently against their own matching
bundles. Run A and B of the same kind sequentially, stopping that kind's earlier
Metro server before starting the other tenant. No arbitrary port/origin option
is accepted. Both use `EXPO_OFFLINE=1`.
SDK 58's `--offline` CLI flag selects LAN hosting and conflicts
with `--localhost`, so the helper uses the offline environment setting instead.

For an operator-authorized device, inspect `adb devices` first. Use the exact
serial. Installation omits `-r`, so it fails rather than replacing an installed
package. It checks the package path and launches the generated activity through
that build's exact development scheme and encoded fixed loopback URL for its
app kind (`http://127.0.0.1:8081` or `http://127.0.0.1:8082`):

```powershell
node scripts/local-android.cjs install '<absolute isolated directory>' '<authorized adb serial>'
```

For a failed/interrupted install, `install '<same directory>' '<same serial>'
--resume` writes a fresh `install-attempt-*` log directory. It retries an absent
package without `-r`. An already installed package is skipped only when its
device base APK SHA-256 exactly matches the verified local artifact. Any other
installed artifact, ambiguous package result or hash failure stops the attempt;
it never replaces a package, clears app data or changes Android verification.

The helper reverses 8080 (API), 8081 or 8082 (this app's Metro), 3000 (the selected local Guest QR
origin), and 54431 (local HTTPS Auth) through ADB. Spring remains bound to
`127.0.0.1`; no LAN binding, firewall change or public
tunnel is needed. Both emulator and authorized USB device can use these loopback
origins. Keep the separate development cleartext API policy limited to the
selected local hosts; Auth always uses HTTPS and validated certificates.

The launch URI has no arbitrary external server input. Record actual UI,
session restart/sign-out, connectivity, tenant identity, screenshots and business
checks independently. A successful install/launch command alone does not prove
the UI loaded, payment, delivery, push notifications or a release candidate GO.

Do not change machine-wide virtualization, install an Android system image, trust
a CA globally, or reboot without operator approval. An ADB `unauthorized` target
requires the device owner's USB-debugging approval; do not infer authorization
from a detected serial alone.

## Guarded installed observations

`scripts/local-android-smoke.cjs` requires an absolute owned stage directory and
the exact authorized device serial. It checks the installed base APK hash,
debug package identity and current same-package focus before reading or acting.
For the existing A Operations stage, for example:

```powershell
node scripts/local-android-smoke.cjs launch 'C:/RestaurantManagementSystem/Restaurant-Platform/.local-integration/android/operations-uZPzeB' '<authorized adb serial>'
node scripts/local-android-smoke.cjs capture 'C:/RestaurantManagementSystem/Restaurant-Platform/.local-integration/android/operations-uZPzeB' '<authorized adb serial>' owner-resume
```

`restart` force-stops only that package and relaunches its exact development URL.
`sign-in <fixture-name>` enters only the existing ignored synthetic account inputs
into empty labelled fields. `tap-label <exact-visible-label>`, `scroll up|down`
and `set-field <exact-accessible-label> <synthetic-value>` use a fresh owned UI
tree; ambiguous targets fail closed. Form input verifies exact readback and sends
no save action. Password fields cannot be captured. App-only XML, PNGs, memory
and sanitized PID logs stay in the owned stage; public JSON contains bounded
sanitized observations. Review a PNG before selecting a credential-free,
QR-capability-free copy for `docs/qa/uxi-14/screenshots/`.

These commands record an input or capture boundary. A successful command does
not automatically certify Auth, role, order, money, accessibility or performance.
Only one operator/agent may drive the phone at a time.

## Controlled native response loss

The optional probe is for one already prepared disposable Customer checkout:

```powershell
node scripts/local-android-network.cjs 'C:/RestaurantManagementSystem/Restaurant-Platform/.local-integration/android/customer-iRDhQd'
```

After reviewing the target tenant and baseline counts, temporarily reverse only
the authorized device's `tcp:8080` to host `tcp:58080`. The loopback probe forwards
canonical `/api/v1/` requests unchanged to Spring `127.0.0.1:8080`; HTTPS Auth on
54431 is unchanged. It discards the first committed successful checkout response
before the installed client receives a receipt. Capture the uncertain UI, then
recover the original attempt/key through the actual UI or an owned restart.
Require a complete same-key receipt response, the visible order receipt and an
independent single persisted order. A transport observation alone is insufficient.

Restore device `tcp:8080` to host `tcp:8080`, then stop only this probe. It stores
route counts, response status and the SHA-256 of the request key, never bodies,
bearer tokens or the key itself. Its five focused tests cover malformed paths,
the intentional loss, truncated/aborted recovery and complete original-key
recovery. The retained 26 November attempt received **zero requests** and is
**NOT RUN** for installed recovery; it was stopped after the device disconnected.
