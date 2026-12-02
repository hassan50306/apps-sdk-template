# Fleek catalog tools

Fleek wholesale buyers can describe what they want in the marketplace assistant, narrow the search with quantity, grade, budget, bundle type, and shipping destination, then ask about a specific offer.

- `search_bundles` returns ranked, in-stock offers and their prices, images, and offer IDs. Exact buyer requirements filter the results before the catalog ranks style matches.
- `get_bundle_details` uses the listing and offer IDs from search and returns current price, stock, and listing details. Unavailable offers return an explanation.

The marketplace assistant owns conversation and product-card rendering. These tools fetch structured catalog data using read-only Supabase calls. The marketplace server authenticates tool calls with a shared bearer token. Existing tutorial tools remain available independently.
