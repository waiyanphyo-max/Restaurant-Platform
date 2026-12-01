# UXI-14 current native Figma references

Read-only capture: **24 November 2026, Asia/Bangkok**. File
`WTKlnQ51UsYuRX2md60Fbn`; session
`8e27f06c-4e09-407d-bbb7-6884f9aec1da`. Each row below was fetched with
`get_design_context`, including its current rendered screenshot, and inspected.
Only whole-screen reference renders are retained. No original food image, logo,
vector asset, Figma object or example catalog/financial record was extracted or
used to populate the application.

These PNGs are **design references**, not installed Android screenshots. The
installed comparison requires successful debug assembly, installation and the
corresponding authenticated screen. A connected physical device alone does not
complete that comparison. No visual PASS is inferred from component tests or a
JavaScript export. See the milestone report for the final installed boundary.

| Reference | Current node | Capture | Acceptance target |
| --- | --- | --- | --- |
| Customer Home/menu | `14:3` | [C01](figma/c01.png) | Current tenant identity; editorial Featured; dynamic menu/variant prices; persistent cart/navigation |
| Product detail | `14:39` | [C02](figma/c02.png) | Variant selection; required/optional modifiers; disabled Add when incomplete; scrollable choices |
| Cart | `14:60` | [C03](figma/c03.png) | Editable configured lines, quantities/removal and subtotal; delivery fee deferred to quote |
| Checkout | `14:88` | [C04](figma/c04.png) | Server quote, destination/contact review, separate COD confirmation |
| Canonical address editor | `38:255` | [C07](figma/c07.png) | Region/District/Township hierarchy, text details, optional Maps/GPS, review/cancel |
| Account | `38:629` | [C14](figma/c14.png) | Account-scoped identity, addresses/language and explicit sign-out |
| Offline recovery | `50:715` | [S36](figma/s36.png) | Truthful session-only draft wording; recheck availability/coverage/quote before confirmation |
| Operations dashboard | `15:3` | [O01](figma/o01.png) | Attention-first workflow; order-cohort sales, collections and unpaid amounts remain distinct |
| Order triage | `15:40` | [O02](figma/o02.png) | New/Active/History, current statuses and server-authorized actions |
| Order actions | `15:82` | [O03](figma/o03.png) | Accept/Complete/Cancel safeguards; fulfillment never implies payment |
| Delivery tasks | `39:328` | [O10](figma/o10.png) | Eligible assignment, current assignee access and COD amount |
| Catalog editing | `39:554` | [O14](figma/o14.png) | Dynamic product/category/price/availability, review/discard and Owner-only editorial boundaries |
| Runtime settings | `39:742` | [O18](figma/o18.png) | Owner/Manager runtime palette, stale-revision recovery; Owner-only logo; release-managed package/icon/splash |
| Cashbook | `39:1222` | [O28](figma/o28.png) | Physical collection/payment events including driver-held cash; excludes unpaid orders/digital payments |

Additional current context/screenshots were reviewed for authentication, QR,
cash and recovery:

| Reference | Current node | Capture | Acceptance target |
| --- | --- | --- | --- |
| Customer email sign-in | `38:679` | [C15](figma/c15.png) | Public Auth origin, real password sign-in; phone controls remain behind provider gates |
| Driver task | `15:104` | [O04](figma/o04.png) | Assigned destination and explicit cash confirmation, distinct from kitchen completion |
| Tables/Common QR | `39:657` | [O16](figma/o16.png) | Private credentials, explicit view/share and ephemeral handling |
| QR replacement | `39:705` | [O17](figma/o17.png) | Explicit sensitive-action review; replacement invalidates old codes |
| Cancellation review | `16:51` | [S05](figma/s05.png) | Meaningful reason; paid/settled cancellation protection; no implied refund |
| Session expiry | `20:30` | [S08](figma/s08.png) | Reauthenticate into authorized scope; private workspace removed |
| Paid cancellation denial | `40:2015` | [S20](figma/s20.png) | Kitchen cancellation cannot reverse recorded collection |
| Ambiguous money response | `40:2378` | [S28](figma/s28.png) | Reconcile existing authoritative record/audit before any retry |

The shared visual structure is a cream canvas, readable dark text, rounded
surface records, pale semantic panels, prominent tenant-colored actions and
persistent bottom navigation/actions. The current design uses Inter and Padauk;
native Burmese shaping, safe areas, keyboard overlap, TalkBack order, 100/200%
text and actual scroll reachability require device observation. O14's returned
reference render omits the Burmese product glyphs even though its design context
contains that text; this is a reference-render limitation, not an application
regression diagnosis.

San Thaw Tar names, original imagery, sample orders, balances and red palette in
these references are illustrative. Synthetic A/B native acceptance must use its
actual server identities, Owner-curated Featured and current runtime themes.
Existing deferred notification-category preferences and unsupported financial
series are not enabled by a design screenshot. No visual discrepancy justifies
rewriting payment, delivery, tenant or idempotency rules.
