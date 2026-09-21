# Make the store actually work: buy something, then track the delivery

Right now the homepage is just pictures. This adds real shopping logic and a delivery simulation you can watch move, plus a courier screen showing the other side.

## What you'll be able to do

1. Browse products and open a product page.
2. Add to cart, change quantities, remove items, see the cart total update.
3. Go to checkout: enter a name and delivery address, pick a delivery speed (standard / express), place the order.
4. Land on an order tracking page that shows the order moving through stages in real time: Placed → Packed → Picked up by courier → Out for delivery → Delivered, with a live ETA countdown and a simple map-ish route line showing the parcel moving from the warehouse to the address.
5. Open a Courier screen listing available orders: accept a job, then tap "Picked up", "Arrived", "Delivered". Whatever the courier does immediately shows up on the customer tracking page.
6. If no courier acts, the simulation auto-advances on a timer so the delivery still completes on its own.

## Pages

- `/` — homepage (existing look), products now clickable and cart count is real
- `/product/$id` — product detail with Add to cart
- `/cart` — cart with quantities and totals
- `/checkout` — address, delivery speed, place order
- `/orders` — list of your orders
- `/order/$id` — live tracking (timeline, ETA, moving parcel)
- `/courier` — courier dashboard: job queue + status controls

## How it works (technical)

- Demo only, no accounts and no backend. State lives in a React context (`CartProvider` + `OrdersProvider`) backed by `localStorage` so a refresh doesn't wipe your order, with hydration-safe reads (`useEffect`, not in state initializers).
- A shared product catalogue module (`src/data/catalog.ts`) replaces the inline arrays in `index.tsx`, reusing the existing generated images.
- Delivery simulation: each order stores `placedAt`, `speed`, and a stage schedule. A single interval ticker in the orders provider advances stages by elapsed time; courier actions write the stage directly and override the timer. Customer and courier tabs stay in sync via a `storage` event listener.
- Route progress is a computed 0–1 value driving a parcel marker along an SVG path — no map library, no external calls.
- Styling stays on the existing semantic tokens in `src/styles.css`; each new route gets its own `head()` metadata.

## Not included

No payments, no real addresses/geocoding, no accounts. Prices and delivery times are fictional demo values.
