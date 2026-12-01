# UXI-14 — Local Android integration and release candidate

Started 24 November 2026; resumed 25 and 26 November 2026, Asia/Bangkok. Scope:
disposable local development only. The earlier session stopped at a Codex usage
limit while Android work remained unfinished; its passing evidence is retained.
Execution is in progress; the final decision below must be read with the command
and installed-device evidence. No hosted or production readiness is implied.

## 1. Baseline and preservation

Branch `uxi/13b-local-integration`, HEAD
`9d6627ea7b6193b1940c56e0d37ac19e5a1f7f26`. The requested PR #55 merge
`9d2ee973434bc0318abb54452971e8866c5d0fad` is not this branch's ancestor, but
both commits have the exact tree `24ab6ed21f0ec6a775aea7cd34e9f635f83acfc3`;
`git diff` between them is empty. No branch change is needed or performed.
Initial tracked/staged changes were empty; only `.postman/` and `postman/` were
untracked. [Baseline](qa/uxi-14/baseline.json) hashes those seven user files,
all 35 migrations, historical evidence and existing native source/configuration.

[Resumed workspace inspection](qa/uxi-14/resume-state.json) confirms the same
branch/HEAD, empty index, preserved seven Postman files, source migrations and
existing native source. Current UXI-14 edits and scratch logs are preserved.
The branch strategy is to continue this uncommitted working tree. No branch
operation is needed; any later branch operation affecting it requires explicit
operator approval before execution.

[26 November continuation check](qa/uxi-14/resume-2026-11-26.json) again confirms
the same branch/HEAD and empty index, exact seven Postman files, all 80 original
native input files, 49 historical evidence files and all 35 ordered migration
hashes. A bounded public-evidence scan found no exact private synthetic account
email/password values in the 59 text evidence files then present.

The team read the complete UXI-13B/13A and multi-tenant acceptance reports,
relevant UXI-13B evidence, Android branding/registry, API and role contracts,
both mobile READMEs and relevant Auth/checkout/operations/provider tests.
No applicable ancestor/repository `AGENTS.md` was found. No reset, stash, switch,
stage, commit, push, merge, hosted write or deployment is authorized or performed.

## 2. KEEP / ADAPT / ADD

| Decision | Implementation |
| --- | --- |
| KEEP | Existing `local:preflight`, `local:infra`, `local:up`, `local:test`, `local:stop`, Android preflight; PostgreSQL 17.11, 35 source migrations, Supabase Auth/Storage, Spring, Admin/Guest, Mailpit and existing guards. |
| KEEP | Real native trees, fixed offline A/B UUIDs, San Thaw Tar registry, historical package/signing identities, normal Firebase failure and production HTTPS/JWT requirements. |
| ADAPT | Explicit device enumeration and physical-device alternative in Android readiness; debug-source-set loopback CA trust and exact local Auth facade; bounded cold test-fixture initialization. |
| ADD | Digest-reviewed actual local native UUID mapping, unique disposable package IDs, isolated debug prepare/build/install/Metro, package-scoped device diagnostics, and opt-in real local delivery/cash API checks. |

## 3. Changed files

The final exact manifest is recorded with the preservation evidence. Main changes
are the existing local runner, Android readiness, registry/Expo/network plugin,
new local HTTPS/Android/native API helpers and regression tests, reproduction
documents, and sanitized `docs/qa/uxi-14/` evidence. No dependency or SQL migration
is introduced. Existing private provider files and `.env` files remain untouched.

## 4. Android environment

[Readiness](qa/uxi-14/android-readiness.json) and
[device environment](qa/uxi-14/device-environment.json): existing Java 21.0.6,
ADB 37.0.0, emulator 36.5.11.0, SDK android-37.0, build-tools 37.0.0,
NDK 27.1.12297006, Gradle wrapper 9.4.1. No toolchain version was lowered.

## 5. Emulator and physical target

`emulator -accel-check` now returns 0: WHPX is installed and usable. Hypervisor
presence is true. `-list-avds` returns zero; no system image is installed.
No virtualization feature, SDK system image, firewall, reboot or global certificate
setting was changed. Optional-feature inspection needs administrator access;
functional acceleration was established without changing that setting.

ADB initially reported one unauthorized physical device. The operator approved
the intended test-device workflow and USB authorization subsequently passed.
The authorized target runs Android 16 / API 36, 1080×2396 pixels, 450 dpi,
initial font scale 1.0. Device serials are omitted from published evidence.

## 6. Local HTTPS Auth

**PASS for host TLS/Auth integration; installed Android acceptance is separate.**
[Five actual checks](qa/uxi-14/local-https-auth.json) prove default trust rejects
the private CA, validated password sign-in retains the original issuer, a second
SDK client restores storage and validates `getUser`, refresh works, and local
sign-out clears the session. That SDK check uses in-memory storage; it is not an
Android SecureStore result.

**Installed Operations Owner Auth/session PASS:**
[five observed checks](qa/uxi-14/native-operations-owner-auth.json) separately
establish real password submission, exact server-backed Owner identity/tenant,
authenticated force-stop restoration, explicit sign-out and signed-out restart.
These are installed Android results rather than the host SDK-memory test above.
Customer native sign-in and retained-session Home/profile observations are also
captured; full Customer checkout/logout acceptance is recorded separately below.

The facade binds only `127.0.0.1:54431`, forwards allowlisted public Auth routes
to the existing gateway, and accepts its actual publishable key. A 14-day local
CA signs a 7-day IP-SAN `127.0.0.1` leaf. Keys remain ignored and server-side.
The additional CA appears only in debug/debugOptimized resources for exactly
`127.0.0.1`, without subdomains or user trust stores. Main/release resources have
no added CA. Android domain trust applies across ports; the Auth origin itself is
fixed to `https://127.0.0.1:54431`. Certificate validation is never disabled.
Spring still validates the original `http://127.0.0.1:54321/auth/v1` issuer and
its existing local JWKS. See [HTTPS reproduction](uxi-14-local-https-auth.md).

## 7. Firebase and Maps

**Firebase provider acceptance BLOCKED.** Both ordinary starter clients have
zero matching Android clients although their configured approved project matches.
Unchanged package IDs:

- Operations: `dev.restaurantplatform.starter.operations.staging.dev`.
- Customer: `dev.restaurantplatform.starter.customer.staging.dev`.

Open the approved Firebase project's **Project settings → General → Your apps**.
Select or add the exact Android package above, download its real Android
`google-services.json`, and configure the ignored `OPERATIONS_GOOGLE_SERVICES_FILE`
or `CUSTOMER_GOOGLE_SERVICES_FILE` relative to the corresponding workspace.
Retain that same approved `MOBILE_FIREBASE_PROJECT_ID`. Repeat for the other app,
then rerun normal `npm run build:mobile:starter` and `npm run verify:frontend`.
Do not edit downloaded JSON or reuse another package's client. Notification tests
of the new disposable native packages require their own exact registrations and
the actual debug signing certificate. No Firebase console mutation was made.

The isolated local helper explicitly requires `--notifications-disabled` and
dotenv-free development. This establishes no push acceptance. Customer Maps is
unconfigured; manual-address/GPS-denial fallback remains the supported boundary.
No billing, Google provider setting or public tunnel is changed.

## 8. Actual native tenant binding

The helper reads the existing owned Guest registry, verifies each actual UUID
through both live Spring menu and branding, and writes an ignored immutable
mapping. Exact SHA-256 acknowledgement is mandatory. Only explicit local
development without EAS/release variables can select it; staging/production fail
closed. A new provisioning run invalidates the prior mapping.

Each actual UUID receives new development packages
`dev.restaurantplatform.local.t<UUID-without-hyphens>.<operations|customer>.dev`.
Fixed fixture UUIDs `...0101`/`...0102` and all real native identities stay unchanged.
An installed package cannot silently change to the next provisioned restaurant.
Final actual UUIDs and package results are recorded in the native build evidence.

Current persisted A is `7aa157b0-ee5c-4d3a-8c50-40c1deb0a219`; B is
`996ac889-8b9d-4910-93d4-8dbc10c8643a`. The successful connected run completed
at `2026-11-24T15:17:41.060Z`. These same IDs feed native binding and the
additional delivery/cash API checks.

## 9. Debug build and installation

Use [the Android runbook](uxi-14-android-development.md). Generation uses the
existing locked Expo template, `--no-install`, and a new ignored isolated directory;
it never regenerates the active native trees. Only public build inputs and the
public CA are copied. Gradle builds only `:app:assembleDebug`. Existing artifact
checks enforce package/version/label/scheme/fingerprint/embedded tenant/API.
Installation selects the exact authorized device and omits `-r`.

**Four arm64 debug APKs PASS** through the existing full artifact verifier; no
production signing or cloud build was used. The retained exact paths, native
bindings and attempt logs are in [build evidence](qa/uxi-14/android-builds.json).

| Tenant / app | APK SHA-256 | Installed boundary |
| --- | --- | --- |
| A Operations | `9736d23438d0cb76faaf0056f51dd82dfbcbc90d5a21689a6506328e7057f1bb` | Installed; Owner Auth/session checks PASS. |
| A Customer | `5e8f3230c634b82c0ff403d9ad23974b675860d0c87b594bb7607cfcdfe156bc` | Installed after operator-approved retry; native Customer checks underway. |
| B Operations | `a6c174fef23fafd7fa839c851d2ca2041493413cdc6af1eccbb547f35cb7f1c8` | Verified APK; installed acceptance recorded separately. |
| B Customer | `aca6dd9b2880b32047bb2751f3338c726b21f976ba96754e6f6e77dd1c8e12d7` | Verified APK; installed acceptance recorded separately. |

[Operations install](qa/uxi-14/operations-install.json) and
[Customer install](qa/uxi-14/customer-install.json) establish installed package
paths and exact local development-client launches. The Customer's initial phone
verification rejection and successful retry remain in
[install attempts](qa/uxi-14/customer-install-attempts.json). SDK `apksigner`
independently verified its APK Signature Scheme v2 signature. Global phone
verification was not disabled. The operator enabled the device's additional USB
input capability after an exact `INJECT_EVENTS` denial; that historical denial
was distinct from Auth/TLS, and actual guarded native input subsequently passed.

Metro uses fixed loopback ports **8081 Operations / 8082 Customer** and the exact
reviewed app scheme, allowing both A applications to run together. The installed
Expo CLI rejects combined `--offline --localhost`; the corrected workflow uses
`--localhost` plus `EXPO_OFFLINE=1`, retaining loopback binding. After a later
interruption, lost device reverse mappings were restored without reinstalling,
resetting data or provisioning new tenants. Missing Android 16 focus data was a
smoke-tool issue: `dumpsys window displays` supplies the current focus; strict
same-package checks remain required. No app crash was inferred from that error.

Resumed build diagnosis found two local-workflow issues before APK assembly:
the first isolated copy lacked the app-scoped dependency link required for
`expo-router`; the next reached an SDK 58 Windows package-refactor glob stall.
The original failed directories/logs are retained. The focused compatibility
preload normalizes only generated drive-absolute Android Java source globs in
the explicit local prebuild child. It changes neither dependency files nor
active native projects. All four actual A/B prebuilds subsequently passed.
The new glob regression and an independent source review passed; existing
expensive suites were not repeated. Ongoing attempts are retained in
[Android build evidence](qa/uxi-14/android-builds.json).

## 10. Customer Android acceptance

Required installed checks include Auth/restoration/sign-out, same-tenant branding
and menu/Featured refresh, variants/modifiers/stock, cart changes, canonical saved
and temporary destinations, manual fallback, delivery quote/checkout/recovery,
history/tracking/reorder and account cleanup. Source/component/export/API results
do not certify these installed interactions. Final per-boundary status follows
the installed evidence; no authentication bypass is permitted.

Observed on the installed A Customer app: real local sign-in and persisted-session
Home restoration, English and Myanmar Home/account rendering, the Owner-curated
Featured product, Large variant at 6,600 MMK and required Mild modifier at 500 MMK.
The Add action remained disabled without the required modifier. Selecting it
enabled Add at 7,100 MMK. Actual cart editing changed quantity 1 to 2 and subtotal
7,100 to 14,200 MMK; removal produced the empty cart. These pre-checkout checks
created no order. Profile contact was saved only as synthetic `09900000001` and
English preference; this establishes no verified-phone or SMS acceptance.
The existing saved-address editor displayed canonical Yangon Region / East Yangon
/ Tamwe identities, optional recipient fields and the explicit Maps-unavailable
manual-text fallback. It was inspected without saving or changing that address.

## 11. Operations Android acceptance

Required installed checks include Owner/Manager/Staff/Driver membership/navigation,
dashboard/orders/actions/early unpaid cancellation, counter and QR/queue workflows,
assignment/reassignment/privacy/pickup/delivery/COD, catalog/stock/palette,
Owner-only Featured/logo/team, finance/cashbook and failure/offline/session states.
These remain distinct from real Spring checks and frontend component tests.

## 12. QR, delivery, payment and financial semantics

The opt-in `local:up -- --native-fixtures` extension uses the same actual A/B
tenants and real local provider identities. It creates synthetic Manager, Staff,
Driver and Customer accounts through local Auth and attaches membership through
the Owner API. It checks canonical address/quotes, discards a successful checkout
body, recovers/replays the original key, and asserts one order. It then checks
preparation → READY, assignment privacy/reassignment → PICKED_UP, denial without
cash confirmation, and explicit synthetic COD confirmation → one actual local
cashbook event. No real cash, online payment, refund or production record exists.

**Kitchen Complete ≠ Physical Pickup ≠ Delivered ≠ Cash Collected.** The runner
requires pending cash before explicit confirmation and matches the eventual
cashbook source/order/amount/collector. Final execution results must accompany
these implementation assertions; the script alone is not acceptance.

**Real local API execution PASS:** [connected evidence](qa/uxi-14/local-journey.json)
records 50 original API-runner requests, 10 Admin provisioning UI checks,
20 Next HTTP checks, 15 additional browser checks, 15 Storage checks,
6 health/CORS checks and 54 additional real-provider Spring requests. Independent
SQL reads confirm exactly four QR orders plus one delivery order, zero duplicates,
and one paid local COD record. The delivery order is
`ef971b84-5014-4b18-85ee-96d044221514`. Both kitchen READY and physical pickup
retained pending payment; missing/false cash confirmation returned
`409 CASH_COLLECTION_REQUIRED`. Explicit synthetic confirmation produced the
single `SALE_RECEIPT` for **8,100 MMK**, matched to the order and Driver collector.
The four QR orders remain PENDING with no inferred collection.

[Guest reload](qa/uxi-14/guest-refresh.json) then observed the same A product,
updated **6,600 MMK** variant price and `#A51D22` runtime palette in actual Guest
HTML. [Attempt ledger](qa/uxi-14/local-attempts.json) retains the first new runner's
405 on a write-only branding route; the corrected runner uses canonical public
branding GET. No Spring API/security contract was changed to fix that mistake.
These are genuine API/web results, not installed Customer/Operations acceptance.

## 13. Tenant isolation

Existing migration/security and A/B integration guards remain intact. Native
tenant/API identity is immutable in the embedded config and checked against the
installed package. Real API tests separately check foreign Owner, other Customer,
foreign restaurant order, assignment and finance denial. No client route, QR,
Auth claim or runtime palette can switch the build's restaurant. Address ownership
remains account-scoped under the existing contract.

## 14. Current Figma and visual review

[Current read-only references](qa/uxi-14/figma-review.md) and
[node/hash inventory](qa/uxi-14/figma-current.json) retain all 14 requested screens
plus eight authentication/QR/payment/safeguard references. These are whole-screen
reference renders, with no asset extraction or Figma mutation. They are not native
screenshots. Synthetic runtime names/palettes and Owner-curated Featured remain
authoritative; design example records and food photos are not used as data.

Actual installed comparisons are in [native visual review](qa/uxi-14/native-visual-review.md).
The first Operations dashboard exposed fully opaque tab PNGs flattened into
solid squares by native `Image.tintColor`. Removing that tint preserves original
artwork bytes, labels, routes and selected tenant backgrounds/text. Focused checks
passed 38 cases plus both mobile typechecks and affected-file lint. Customer
Home/Menu/Cart/Orders/Account pictograms now visibly render in actual English and
Myanmar captures. Operations closure requires its post-fix authenticated capture.
A separately reproduced opaque food-placeholder tint has the same narrow fix
under focused verification; no Figma food photo or asset is substituted.

## 15. Accessibility and performance

Android-only Burmese shaping, English/Burmese localization, 100/200% text,
keyboard, safe areas, TalkBack/focus, long lists, QR navigation, A/B themes,
offline recovery and app transitions require installed observation. The bounded
smoke helper captures only a verified foreground task-owned package, app-only XML,
PID-filtered sanitized logs and memory diagnostics. A capture is not automatically
a performance or accessibility PASS. No performance target is claimed without
measurements. Original device settings must be restored after any authorized test.

At the observed 100% system font setting, actual Customer English/Myanmar Home
and account screens render both scripts; canonical address controls and tab
pictograms are visible. The address form scrolls above the bottom tab area.
These frames do not certify 200% scaling, TalkBack behavior or localization
quality. The development client's floating Tools control is a debug overlay;
the device's green refresh-rate indicator is not a measured app frame-rate result.

## 16. Regression verification

Normal frontend typecheck/lint/tests and Admin/Guest builds completed. The ordinary
aggregate retains its Firebase failure; separately labelled development exports
do not replace it. Full backend verification initially failed the 10-second
concurrency setup barrier, reproduced in the unchanged focused test. Thread
diagnostics showed pending cold ByteBuddy/Mockito fixture instrumentation before
the start barrier. The focused fix allows bounded setup and surfaces worker
exceptions, preserving actual transaction synchronization, 8-second database lock,
20-second results and exact concurrency/rollback assertions. Focused rerun passed;
full verification/PG17 guard results are recorded in the final ledger.

## 17. Status and evidence ledger

PASS means the named check actually executed successfully. FAIL means execution
failed. SKIPPED means an explicit test skip. BLOCKED means a prerequisite prevented
acceptance. NOT RUN means no execution occurred. Separate counts are never added
into a fabricated continuous installed-app journey.

The final ledger separates Web/API/Auth, Android JavaScript export, debug APK,
installed Android, native providers, local release candidate and hosted readiness.

| Boundary | Executed outcome | Evidence |
| --- | --- | --- |
| Full backend `clean verify` | PASS: 606 executed, 0 failures/errors; 56 explicit opt-in skips out of 662 discovered | [Regression results](qa/uxi-14/regression-results.json) |
| Mandatory PostgreSQL 17 | PASS: 23/23, no skips; 17.11 and 35 ordered source migrations | [Database guard](qa/uxi-14/regression-postgres17.json) |
| Full frontend source checks | PASS: typecheck/lint, 2,146 distinct test cases; Admin and Guest builds PASS | [Regression results](qa/uxi-14/regression-results.json) |
| Ordinary `verify:frontend` | FAIL at missing Operations Firebase Android client; independent Customer starter also FAIL | [Regression results](qa/uxi-14/regression-results.json) |
| Isolated A/B JavaScript exports | PASS: four exports, fixed fixture identities, notifications disabled | [Export results](qa/uxi-14/regression-exports.json) |
| Real local Auth/Admin/Spring/Guest/Storage | PASS within documented API/web boundary | [Connected results](qa/uxi-14/local-journey.json) |
| Actual UUID A/B debug APKs | PASS: all four artifacts; A apps installed and launched | [Build results](qa/uxi-14/android-builds.json) |
| Installed Operations Owner Auth/session | PASS: five observed checks | [Native Auth](qa/uxi-14/native-operations-owner-auth.json) |
| Full native business journey | IN PROGRESS; individual captures do not establish completion | Sections 10–15 |
| Firebase push | BLOCKED: no approved matching clients; no disabled-fixture push claim | Section 7 |
| Hosted/production | NOT RUN / NO-GO | Section 19 |

These retained full suites are not repeated for subsequent focused native tooling
and rendering fixes. Affected focused checks and installed rechecks are recorded
with each fix; overlapping test cases are not added to the full-suite count.

## 18. Remaining local issues

Matching Firebase clients remain unavailable. Full installed and provider
acceptance cannot be inferred from source tests, the local HTTPS check, ADB device
authorization or JavaScript export. Any native build prerequisite or failed check
must retain its exact final boundary in this report.

## 19. External release gates

Hosted migration/principal parity, production provider configuration, approved
artwork/media/domains, historical application/signing/version review, staging
signed-device/provider/accessibility acceptance and release-owner approval remain
separate. No hosting, paid service, hosted Supabase SQL, real invitation/order,
real financial transaction, production signing, EAS cloud build or Play publication
is performed or authorized here.

## 20. Local release-candidate recommendation

**NO-GO pending actual required native, provider, security and business-critical
acceptance.** Implementation progress and passing independent checks do not make
the complete cross-app journey pass. Hosted/production readiness is NOT RUN and
NO-GO. The final execution update must retain these boundaries.
