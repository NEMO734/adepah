# Make the store actually work: browse, buy, then track the delivery

Right now the homepage is just pictures — the tabs, categories and products don't go anywhere. This makes the whole flow real: click a category, see a results list, open a product, buy it, and watch the delivery move (with a courier side too).

## What you'll be able to do

1. Click any top tab or category card and land on a real category page with a filtered product list (sort by price/rating, basic filters).
2. Use the search bar — it goes to a results page for what you typed.
3. Open a product page: gallery, title, price, rating, stock, delivery estimate, quantity picker, "Add to cart" and "Buy now". At least one product (a 27-inch computer monitor) is fully fleshed out with multiple photos, bullet specs and reviews so the whole path is testable end to end.
4. Add to cart, change quantities, remove items, real cart total and a real cart badge count.
5. Checkout: name, delivery address, delivery speed (standard / express), place order.
6. Order tracking page: stages move in real time — Placed → Packed → Picked up → Out for delivery → Delivered — with a live ETA countdown and a parcel marker moving along a route line.
7. Courier screen: see waiting jobs, accept one, then mark Picked up / Arrived / Delivered. Those actions instantly change what the customer sees.
8. If nobody acts as courier, the delivery auto-advances on a timer so it always completes.

## Pages

- `/` — homepage, now with everything clickable
- `/c/$category` — category listing (Electronics, Home, Fashion, Kitchen, Monitors, Deals)
- `/search` — search results for the typed query
- `/product/$id` — product detail
- `/cart`, `/checkout`
- `/orders` — order list
- `/order/$id` — live tracking
- `/courier` — courier dashboard

## How it works (technical)

- Demo only, no accounts and no backend. Cart and orders live in React context backed by `localStorage`, read hydration-safely in `useEffect`.
- A shared catalogue module (`src/data/catalog.ts`) holds ~20 original products across categories with slugs, specs, ratings and review snippets; the monitor entry is the detailed one. Homepage arrays are replaced by reads from it. Product imagery is generated originals — no copied Amazon assets, text or branding.
- Category/search pages filter and sort from that module; search is a client-side match on title, category and specs.
- Delivery sim: each order stores `placedAt`, `speed` and a stage schedule; one interval ticker advances stages by elapsed time, courier actions override it, and a `storage` listener keeps customer and courier tabs in sync.
- Parcel position is a computed 0–1 value along an SVG path — no map library, no external calls.
- Existing semantic tokens in `src/styles.css` stay the source of styling; every new route gets its own `head()` metadata, and `$`-param routes are navigated with `<Link to params>`.

## Not included

No payments, no real addresses or geocoding, no accounts. All products, prices, reviews and delivery times are fictional demo content.
