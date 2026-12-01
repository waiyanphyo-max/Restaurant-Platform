# Installed Android comparison checklist

Prepared **25 November 2026, Asia/Bangkok**, from the retained 24 November
[current Figma dossier](figma-review.md) and [22-reference inventory](figma-current.json).
No reference was fetched again. This is a pending checklist, not device evidence.

1. Reconnect the authorized device and verify its ADB state is `device`. Retain
   the current persisted A/B UUIDs from [native mapping](native-tenant-mapping.json);
   do not reprovision or substitute fixed export-fixture UUIDs. Select the exact
   verified isolated APK directory and confirm installed package/hash/fingerprint.
2. Start matching isolated Metro on loopback, restore the explicit ADB reverse
   mappings, and observe the actual app after the development launcher. Confirm
   real local API data and validated HTTPS Auth. A successful install, launch or
   sign-in-form submission alone is insufficient.
3. Capture the screen, app-owned accessibility tree, scoped logs and measured
   memory using the existing smoke helper. Use synthetic data only; submit or
   clear password fields first, and capture QR management lists before exposing
   any credential. Review screenshots/logs before sharing them.

```powershell
node scripts/local-android-smoke.cjs capture '<verified isolated directory>' '<authorized serial>' 'customer-a-home-100'
```

For each row record **PASS / FAIL / BLOCKED / NOT RUN**, the installed capture,
tenant UUID, role, locale, text scale and exact observed difference. Compare
logical layout and behavior at the device's viewport; do not stretch the
390-pixel Figma frame to manufacture pixel equality. Use current A/B runtime
themes and synthetic catalog values. Figma's San Thaw Tar photos, names, example
amounts and palette are not acceptance data.

| Installed screen | Retained reference | Observe before marking PASS |
| --- | --- | --- |
| Customer Home/menu | [C01](figma/c01.png) | Correct A/B identity/theme; refreshed server menu; Owner-curated Featured; readable cards and reachable persistent navigation |
| Product | [C02](figma/c02.png) | Variant price; required/optional selections; unavailable/stock handling; incomplete Add disabled; choices and note reachable |
| Cart | [C03](figma/c03.png) | Configured lines, quantity/edit/remove and current subtotal; delivery fee not invented; checkout action reachable |
| Checkout | [C04](figma/c04.png) | Current server destination/quote/totals; explicit COD review/confirm; one actual local order; original-key recovery observed separately |
| Address | [C07](figma/c07.png) | Canonical hierarchy reset/selection; saved/temporary separation; manual text fallback; optional Maps/GPS truthfully available or blocked |
| Account | [C14](figma/c14.png) | Account/tenant scope, EN/MM language, real session restoration after restart, sign-out removes private state |
| Offline/recovery | [S36](figma/s36.png) | Truthful draft/restart limits; failure feedback; revalidated menu/coverage/quote after reconnect; no duplicate listeners/requests |
| Operations dashboard | [O01](figma/o01.png) | Real authorized role/tenant; attention items; sales, collected money and outstanding amounts remain separate |
| Orders | [O02](figma/o02.png) | Correct triage/status/pagination; readable long records; authorized actions; Staff/Driver scope enforced |
| Order actions | [O03](figma/o03.png) | Fresh server actions; Accept/Complete/Cancel review; meaningful reason; kitchen completion does not collect cash or confirm pickup |
| Delivery | [O10](figma/o10.png), [O04](figma/o04.png) | Assignment/reassignment privacy; physical pickup separate; assigned driver; explicit COD confirmation; server-confirmed history |
| Catalog | [O14](figma/o14.png) | Real product/variant/modifier/stock controls; review/discard; Manager catalog grant and Owner-only Featured/logo boundaries |
| Runtime settings | [O18](figma/o18.png) | Reviewed palette change, refreshed current tenant theme, stale/error feedback; native package/icon/splash unchanged |
| Cashbook | [O28](figma/o28.png) | Actual synthetic collection event and amount; unpaid orders excluded; driver-held cash semantics; Staff/Driver denial |

Also observe sign-in/expired-session [C15](figma/c15.png)/[S08](figma/s08.png),
QR privacy/replacement [O16](figma/o16.png)/[O17](figma/o17.png), cancellation
[S05](figma/s05.png)/[S20](figma/s20.png), and ambiguous-money recovery
[S28](figma/s28.png) when those states can be exercised safely. Never create a
second money/order write merely to obtain a screenshot.

Repeat representative long-content screens for **A and B**, **English/Burmese**,
and **100%/200% text scale**. Record/restore the device's original text scale.
Check Burmese shaping, focus/accessible names and screen-reader navigation where
supported; keyboard show/dismiss; safe areas; full scroll access to final fields,
tabs and confirmations; foreground/background/restart; offline recovery. Retain
actual memory/CPU/request measurements and their observation interval before
claiming performance. One memory snapshot is not a performance target PASS.

The O14 design render itself omits Burmese glyphs present in its context. Treat
that retained reference limitation separately from observed native font behavior.
Keep every unavailable screen/state BLOCKED or NOT RUN. Notification-disabled
fixtures establish no push-provider acceptance, and installed visual checks do
not establish the complete cross-app journey unless every real step is observed.
