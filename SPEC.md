# Fleek catalog tools

Fleek wholesale buyers can describe what they want in the marketplace assistant, narrow the search with quantity, grade, budget, bundle type, and shipping destination, then ask about a specific offer.

- `search_bundles` returns ranked, in-stock offers and their prices, images, and offer IDs. Exact buyer requirements filter the results before the catalog ranks style matches.
- `get_bundle_details` uses the listing and offer IDs from search and returns current price, stock, and listing details. Unavailable offers return an explanation.
- `add_to_cart` checks the exact offer against current stock and sets its bundle count in a supplied preview cart, or starts a cart when no snapshot is supplied. An assistant can use the same tool only after the buyer asks to add an offer.
- `checkout` rechecks all exact offers and quantities before returning the storefront preview URL. The buyer opens it explicitly. The preview has no payment, order submission, or inventory reservation.

The storefront assistant and the MCP view render the same ranked offers. These tools fetch structured catalog data using read-only Supabase calls. The marketplace server authenticates tool calls with a shared bearer token. Existing tutorial tools remain available independently.

The inline MCP carousel has a transparent, flush frame for ChatGPT and Claude. Each borderless card places the synthetic catalog photograph above the offer name, grade, piece count, price, and availability. Round translucent chevron buttons overlay the photo edges and slide the track one card at a time. The carousel shows one card in narrow views and two when there is room, and respects the user’s reduced-motion setting.

Catalog images are served by the MCP app. Selecting a card opens a compact offer detail with an illustrative photo, per-piece and bundle prices, bundle size, stock, and Add to cart. The About this bundle section uses the synthetic listing description and available product facts. Condition, composition, and shipping details open on demand. Grade percentages describe the listing, and composition counts are displayed only when they sum to the selected base offer's size.

View cart opens the full cart inside the same widget. The buyer can review offers, sizes, piece counts, line totals and subtotal, update bundle counts or remove lines before preview checkout. The cart is scoped to that view, and the same cart snapshot is available for conversational tool calls. A configured storefront origin enables the exact listing link and the mock checkout destination. The view adapts to the host's light or dark theme.
