# UXI-14 installed Android visual observations

25–26 November 2026, Asia/Bangkok. This review uses retained Figma references and
actual installed-app captures. No Figma reference was fetched again and no device
input was sent by this reviewer. The focused, component-owner-approved source
fix described below followed the reproduced icon finding. Capture-tool PASS
means identity/capture succeeded; the observed
screen and its acceptance limits are stated separately below.

## Observed Operations A signed-out screen

Source evidence:
[installed observation](native-operations-2026-11-25T07-35-06-604Z-native-owner-signed-out.json).
Capture time: **25 November 2026, 14:35:06 Asia/Bangkok**. The selected PNG was
visually reviewed for credentials and QR capabilities before an exclusive,
byte-identical copy was retained:

![Installed Operations A signed-out screen](screenshots/operations-a-signed-out-20261125T073506604Z.png)

| Fact | Observed value / boundary |
| --- | --- |
| Installed app | `dev.restaurantplatform.local.t7aa157b0ee5c4d3a8c5040c1deb0a219.operations.dev` |
| Tenant | A, `7aa157b0-ee5c-4d3a-8c50-40c1deb0a219` |
| Role/state | Signed out; the filename's Owner label does not establish authenticated Owner membership |
| Visible language | English; Burmese rendering not shown |
| Capture dimensions | 1080 × 2396 pixels |
| Text scale | [Device `font_scale=1.0`](native-font-scale-observation.json) read at 14:39:00 Asia/Bangkok; this frame was captured at 14:35:06. No 200% run performed |
| APK SHA-256 | `9736d23438d0cb76faaf0056f51dd82dfbcbc90d5a21689a6506328e7057f1bb` |
| Build fingerprint | `sha256:1dd65e61658413e9e6fa3f36f82e7f59cc8ae86a90f184ad241297ec30fa4035` |
| Selected PNG SHA-256 | `127c669ac718082de18a6dea94114c215657590e4caff9131036fdb8c1cbc067` |
| Screenshot privacy | Empty email/password fields; no QR capability, token or private order/customer record visible |
| Provider class | Notification-disabled development fixture; no push acceptance |

The restaurant name, team-sign-in explanation, labelled Email and Password
fields, and red Sign in action are visible and readable at this resting state.
The card and all three controls fit horizontally and are not visibly clipped.
The app-owned accessibility tree exposes those labels; this does not establish
TalkBack order, spoken feedback or keyboard focus behavior. A floating development
Tools gear and a green refresh-rate indicator overlay are present. They are
diagnostic overlays, not product design elements or measured frame-rate results.

The red action and white canvas are visually consistent with the reviewed local
A mapping (`#A51D22` primary, `#FFFFFF` background). The brown A-mark is the
existing synthetic fixture artwork. These differ intentionally from San Thaw
Tar's logo and cream design-example canvas. This signed-out capture proves
visible embedded tenant presentation, not a newly fetched authenticated runtime
branding response or an Owner logo upload.

The appropriate retained authentication comparison is the **shared foundation**
of [C15 Customer sign-in](figma/c15.png): readable hierarchy, labelled rounded
fields, high-contrast primary action and generous spacing. C15 is not an
Operations screen. Its Customer account-creation/recovery/phone controls and
bottom-pinned action are therefore not treated as missing Operations features.
Operations currently uses a bordered Team sign in card with an inline action,
stronger field/button outlines and substantial free space below. That is an
observed layout difference; this review makes no exact Operations/Figma or
pixel-fidelity PASS from a Customer reference.

No reproducible application visual defect is established by this frame.
Authenticated membership, successful sign-in, session restoration, sign-out,
runtime refresh, error/recovery, keyboard, 200% text, Burmese and accessibility
remain separate checks. Its single debug memory snapshot reports PSS 379,555 kB
and RSS 516,968 kB; it is not a responsiveness, leak, CPU or performance-target
PASS.

## Observed Operations A Owner dashboard

The [22:51:51 observation](native-operations-2026-11-25T15-51-51-030Z-native-owner-runtime-restored.json)
shows the actual application workspace, A's restaurant name and fixture logo,
**Owner · development**, and **New orders 2**. The
[22:52:53 post-force-stop observation](native-operations-2026-11-25T15-52-53-800Z-native-owner-after-force-stop.json)
shows the same dashboard again. Times are 25 November 2026, Asia/Bangkok.
These are distinct from the earlier development-launcher frames.

![Installed Operations A Owner dashboard](screenshots/operations-a-owner-dashboard-20261125T155151030Z.png)

| Fact | Observed value / boundary |
| --- | --- |
| App/tenant/APK/fingerprint | Same verified Operations A identity and APK recorded above |
| Displayed role | Owner · development, within the rendered workspace |
| Language | English interface; Myanmar language-switch label visible, but a complete Burmese screen was not tested here |
| Text scale | Last linked setting observation is `font_scale=1.0`; no 200% run or intervening setting change is recorded |
| Source image | 1080 × 2396 pixels; synthetic counts only, no credential or QR capability visible |
| Selected dashboard PNG SHA-256 | `70f63ab9ecfb9e7ad63a65f72a6e1897d5c600ca82676aa5d8359c4d88a37dec` |
| [Selected post-force-stop PNG](screenshots/operations-a-owner-restored-dashboard-20261125T155253800Z.png) SHA-256 | `21a661e525db48f3ad3985c8163d647cc45daee1158a92d58c054d4b82ce886c` |

Against retained [O01](figma/o01.png), the app shows the expected attention-first
heading, readable operational counts, counter-order shortcut, current tenant/role
identity and persistent Today/Orders/Delivery/More labels. The actual five-count
operational grid takes more vertical space than the illustrative design; further
sections continue below the viewport. No absent financial metric is inferred
without scrolling, and no sample design total is substituted for server data.
White canvas and pale beige selected-tab/shortcut surfaces follow A's approved
local white/background and `#F4EEDD` secondary mapping; Figma's cream/green
example surfaces and sample count3 are not required synthetic values.

**UXI14-V01 — FAIL for navigation artwork:** all four bottom-tab artwork slots
are solid squares rather than O01's distinct line icons. This reproduces before
and after force-stop. Read-only source inspection found that `Image.tintColor`
is applied to 24×24 PNGs whose every alpha value is255; Android therefore tints
the whole bitmap. Source and isolated-copy hashes match. The
[focused diagnostic](native-navigation-icon-diagnostic.json) identifies the
component and exact assets. Tab labels remain readable. The component owner
approved removing only `Image.tintColor` from Operations and Customer tab
layouts, retaining every original PNG, selected tenant background/text colors,
accessible labels and routes. Focused regressions cover both tenant color
examples. Reviewed layouts were copied into all four owned isolated stages
only after prior-stage/ownership checks and the Auth-agent handoff. No APK,
embedded identity, dependency, asset or security setting changed. Corrected
installed evidence remains required before closing this finding.

[Focused verification](native-navigation-fix-verification.json) passes: two
Operations and 36 Customer navigation cases, both mobile typechecks, and lint
for the four changed layout/test files. Four of these cases are the new
two-theme bitmap regressions. These incremental checks do not rerun or replace
the retained full regression evidence.

Customer's five tab PNGs have the same fully opaque 24×24 RGBA contract and its
layout had the same tint callsite. Its source fix is covered separately; no
installed Customer pre-fix screenshot is available and no Customer visual PASS
is inferred from the Operations reproduction.

The floating development Tools gear overlaps the Myanmar language control in
these frames. This is a debug-overlay obstruction, separated from product
header layout; unobstructed language-control interaction is not accepted here.
The green numeric overlay is not interpreted as measured application FPS.
The dashboard is therefore **PARTIALLY OBSERVED; visual signoff FAIL/open**,
not a complete O01 design, accessibility, performance or business-workflow PASS.

Historical captures named
[after-signin](native-operations-2026-11-25T15-49-18-106Z-native-owner-after-signin.json)
and [reconnected](native-operations-2026-11-25T15-49-54-842Z-native-owner-reconnected.json)
show the development launcher and a Metro-loopback loading failure respectively.
They are retained as development-runtime diagnostics, **NOT business screens or
Auth acceptance**, despite their filenames. Later visible Owner workspace
captures establish the observed dashboard boundary separately.

## Observed Customer A screens

Reviewed actual Customer PNGs from 25 November, 23:12–23:13, and 26 November, 22:47–22:54,
Asia/Bangkok. The [selected-image manifest](native-customer-visual-selection.json)
records exact source captures, PNG hashes, dimensions, locales and boundaries.
Eight credential-free/QR-free images were copied byte-identically with exclusive
filenames; only disposable synthetic account/address/catalog data is visible.

| Binding | Observed value |
| --- | --- |
| Installed app | `dev.restaurantplatform.local.t7aa157b0ee5c4d3a8c5040c1deb0a219.customer.dev` |
| Tenant | A, `7aa157b0-ee5c-4d3a-8c50-40c1deb0a219` |
| APK SHA-256 | `5e8f3230c634b82c0ff403d9ad23974b675860d0c87b594bb7607cfcdfe156bc` |
| Build fingerprint | `sha256:2dba80377d9fff1ecb3213be8c16023645554e1908026ed28258aebf568ca36f` |
| State/role | Authenticated Customer application screens observed; account/provider lifecycle acceptance remains separately evidenced |
| Scale | Configured 100%, last retained system observations 1.0 on 25 November; no 200% run or new scale measurement claimed |
| Dimensions/provider | 1080 × 2396 pixels; notification-disabled development fixture |

| Screen / retained Figma target | Actual reviewed images | Observed result and limit |
| --- | --- | --- |
| C01 Home/menu, [reference](figma/c01.png) | [Myanmar Home](screenshots/customer-a-c01-mm-20261125T161233700Z.png), [English Home](screenshots/customer-a-c01-en-20261126T155121317Z.png), [English Menu](screenshots/customer-a-menu-en-20261126T155149316Z.png) | Same A identity/logo, synthetic destination, red primary, white canvas and pale beige secondary; current Featured `Local A rice`, 6,600 MMK. Menu search/category controls and available-product row visible. Five distinct tab pictograms render after the fix. Home routes through Explore the menu rather than reproducing C01's inline search layout. This is a partial native structural comparison, not exact pixel signoff. |
| C14 Account, [reference](figma/c14.png) | [Myanmar Account](screenshots/customer-a-c14-mm-20261125T161332699Z.png) | Customer display name, account-privacy explanation, contact/profile controls and language section render in Burmese. Additional 26 November profile captures show saved synthetic-address controls and English/Myanmar profile choices. Long content scrolls beyond one frame; no unseen sign-out or notification control is accepted from this screenshot. |
| C02 Product, [reference](figma/c02.png) | [Required choices](screenshots/customer-a-c02-required-en-20261126T155212294Z.png), [disabled Add safeguard](screenshots/customer-a-c02-disabled-en-20261126T155253552Z.png), [complete selection](screenshots/customer-a-c02-selected-en-20261126T155317400Z.png) | Large variant 6,600 MMK; required Spice choose 1 with 0 selected; Add is disabled in captured XML (`enabled=false`). After Mild + 500 selection the visible estimate is 7,100 MMK and captured Add is enabled. Quantity/preparation controls remain reachable in the scrolled views. Optional-modifier, stock-change and checkout acceptance are not inferred. |
| C03 Cart, [reference](figma/c03.png) | [One configured line](screenshots/customer-a-c03-cart-en-20261126T155424553Z.png) | `Local A rice × 1`, Large, Mild, 7,100 MMK estimate; Edit/Remove, Cart · 1, current subtotal and Continue to checkout visible. Text explicitly defers price/availability/delivery-fee validation to the server quote. This frame is a cart observation, not order submission, payment or delivery evidence. |

The Myanmar frames visibly render Burmese glyphs and wrapped text, while the
catalog's synthetic English product name stays server supplied. A native
linguistic review, complete font-shaping/reading-order assessment, TalkBack,
keyboard/safe-area transitions and 200% reflow remain unaccepted. The fixed bottom
navigation is visible in both languages. Approved A runtime colors and fixture
artwork remain separate from Figma's San Thaw Tar imagery, sample prices and
cream/green example theme. No design food photo was extracted or substituted.

**UXI14-V01 Customer recheck — PASS for tab pictograms:** actual post-stage-copy
Customer Home/Menu/Account/Product/Cart frames show distinct Home, Menu, Cart,
Orders and Account artwork. Original opaque PNG colors and tenant selected
background/text remain visible. This closes only the Customer-side recheck;
there is no Customer pre-fix installed capture. The overall finding remains
open until an authenticated Operations post-fix capture is reviewed.

**UXI14-V02 — missing-photo pictogram:** Home/Menu/Product show a solid grey
square in the unavailable-photo slot. Read-only inspection confirms the same
fully opaque 24 × 24 `food.png` is tinted by Customer `FoodMedia` and Operations
`CounterProductMedia`; both unchanged assets have SHA-256
`86362c0599c42ec601d6bea07add1dc2ab056678a52f3cfe1d33b21a2382a017`.
The component owner approved the same focused no-tint correction, preserving
image URL/loading/error handling, original asset bytes and accessible unavailable
labels. Focused source verification and staging/device recheck are recorded
separately. The Operations counter fallback is a matching source contract,
not an installed Operations observation yet.

## Required screen comparison boundary

Operations O01 and Customer C01/C02/C03/C14 now have the limited installed
comparisons above. Operations navigation and the photo-fallback finding still
require their corrected installed checks. Required Customer C04/C07/S36 and
Operations O02/O03/O10/O14/O18/O28 comparisons remain **NOT RUN** at this review
checkpoint. No screen or journey is inferred from a sign-in-form submission or
from API/component/JavaScript-export evidence. The
[device comparison checklist](android-visual-checklist.md) and
[retained reference dossier](figma-review.md) define the next per-screen checks.
Only subsequently observed screens should be added as accepted evidence.
