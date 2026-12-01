# Native Operations journey preparation

Source review only. The actions below are **not device acceptance results**. Use
the existing synthetic actors and the A app's immutable restaurant binding.
The current A product is `b68fd956-33c0-49ed-b61b-2e49a4c9e5fc`; its Large variant
is `65f08427-adea-443f-a0ae-5864f436076e`. The read-only state helper records the
current prices, stock, theme revision, order/payment/task states and cash events.

| Task | Route and exact controls |
| --- | --- |
| Owner variant price | `/menu` → `View Local A rice` → `Edit variant Large` → `Variant price (whole currency amount)` → `Review variant` → dialog `Save variant`. The server-confirmed result says `Variant save confirmed by the server.` Existing order item prices remain unchanged. |
| Owner/Manager runtime theme | `/settings` (navigation label `Restaurant`) → `Edit runtime palette` → `Primary color`, `Secondary color`, `Background color` → optional `Preview palette` → `Review palette changes` → dialog `Save palette`. Preview alone does not persist. |
| Accept a new order | `/orders` or `/order/<orderUUID>` → `Accept · လက်ခံမည်` → dialog `Review order action · ဆောင်ရွက်ချက် စစ်ဆေးရန်` → same `Accept · လက်ခံမည်` confirmation. |
| Complete kitchen preparation | The accepted order → `Complete · ပြီးဆုံးမည်` → same review dialog/confirmation. Delivery orders become READY. There is no separate native PREPARING action. Pickup, delivery and COD are separate. |
| Owner/Manager assignment | `/deliveries` → `Delivery details and actions` → select the eligible member button ending `· DELIVERY DRIVER` (or the intended Staff member) → `Assign / reassign member` → dialog `Confirm delivery action` → `Confirm`. A stale revision requires refresh and another review. |
| Driver physical pickup | Driver `/deliveries` → `Open assigned delivery` → `/delivery/<deliveryUUID>` → `Mark picked up` → dialog `Confirm delivery update` → `Confirm`. Server order becomes OUT_FOR_DELIVERY; payment stays PENDING. |
| Driver explicit synthetic COD | Same assigned task → checkbox `I collected the cash due for this delivery` → `Mark delivered` → dialog `Confirm delivery update` → `Confirm`. Without the checkbox, delivery completion is disabled. Confirm only the disposable synthetic scenario; no real money moves. |
| Owner finance read | `/accounting` → cashbook controls; compare actual SALE_RECEIPT rows with the independent helper. The prior API-only delivery already produced a historical cash event; distinguish the new native event by order UUID. |

Bounded Manager checks: Menu/Restaurant/Deliveries are available; Team is
Owner-only. Featured selection and logo controls remain Owner-only. A Manager can
perform the reviewed assignment/reassignment above. Check Driver task access
after reassignment through real reads; do not infer privacy from a hidden row.

Bounded Staff checks: Menu is read-only (no catalog edit controls); Restaurant,
Team and finance routes are forbidden. Orders can perform permitted early unpaid
cancellation. Use an actual PENDING/ACCEPTED unpaid synthetic order, choose
`Cancel order · ပယ်ဖျက်မည်`, enter the required `Cancellation reason
(10–500 characters) · ပယ်ဖျက်ရသည့် အကြောင်းပြချက်`, then review/confirm. Cancellation
does not collect cash or issue a refund. The retained A Table QR
`83760f24-c3e1-4fa4-9c9a-0e4d910f15d0` and Common QR
`f7384048-253b-4265-ae64-1fd77b59a0bb` were pending/unpaid at the initial read;
re-read before choosing either. Staff/Driver delivery lists show only assignments
to the signed-in actor. Driver has no kitchen-order or finance access.

The ignored read-only helper uses real local Auth grants in memory and GET-only
Spring business endpoints; it never provisions, changes an order or writes SQL:

```powershell
node .local-integration/uxi14-state.cjs snapshot before-native-checkout
node .local-integration/uxi14-state.cjs detail '<actual order UUID>'
node .local-integration/uxi14-state.cjs isolation '<actual order UUID>'
```

Snapshots are immutable public QA JSON with no emails, phones, addresses,
passwords, bearer tokens or request keys. Finance uses an explicit date range
from the retained fixture journey through the following UTC day, so a pause
across calendar days does not hide the earlier collection event.

For the installed Customer response-loss check, start the reviewed probe with an
**absolute** owned Customer directory:

```powershell
node scripts/local-android-network.cjs 'C:\RestaurantManagementSystem\Restaurant-Platform\.local-integration\android\customer-iRDhQd'
```

It binds only `127.0.0.1:58080` and forwards only to Spring
`127.0.0.1:8080`. Reverse only the authorized device's `tcp:8080` to host
`tcp:58080` for this test; Auth `54431` and the per-kind Metros stay unchanged.
Restore `tcp:8080` → `tcp:8080` afterwards. One successful checkout response is
deliberately discarded after Spring's successful headers. Transport PASS needs
a complete, error-free same-key response; truncated replies and client resets
cannot pass. The UI receipt and independent order count/history remain separate
checks. A started probe with no device forwarding/requests is NOT RUN.
