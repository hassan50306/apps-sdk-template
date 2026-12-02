import { z } from "zod";

const grade = z.enum(["A", "B", "C", "A/B", "B/C", "A/B/C", "New With Tags", "New Without Tags"]);
const bundleType = z.enum(["Exact", "Representative", "Handpick"]);
const country = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/);
export const catalogId = z.string().trim().min(1).max(120).regex(/^[a-z0-9][a-z0-9-]*$/);
const imagePath = z.string().regex(/^\/catalog\/[a-z0-9][a-z0-9._-]*\.(?:webp|png|jpe?g|avif)$/i);
const quantity = z.number().int().positive();
const money = z.number().nonnegative();

export const searchBundlesInput = z.strictObject({
  query: z.string().trim().max(256).describe("Free-text style or category to match. Leave empty to search by the supplied filters alone."),
  exactQuantity: quantity.optional().describe("Required exact number of pieces in a single offer."),
  minQuantity: quantity.optional().describe("Minimum number of pieces in a single offer."),
  maxQuantity: quantity.optional().describe("Maximum number of pieces in a single offer."),
  unitMax: money.optional().describe("Maximum price in GBP per piece."),
  totalMax: money.optional().describe("Maximum total offer price in GBP."),
  grade: grade.optional(),
  bundleType: bundleType.optional(),
  shipTo: country.optional().describe("Two-letter shipping destination code. Use GB for the UK."),
}).refine(
  ({ minQuantity, maxQuantity, exactQuantity }) =>
    (minQuantity ?? 1) <= (maxQuantity ?? Infinity) &&
    (exactQuantity === undefined || (
      exactQuantity >= (minQuantity ?? 1) && exactQuantity <= (maxQuantity ?? Infinity)
    )),
  { message: "Bundle quantity filters must describe a consistent range." },
);

export const bundleDetailsInput = z.strictObject({
  listingId: catalogId,
  offerId: catalogId.optional().describe("Use the exact offer ID from the search result to check that offer."),
});

export const bundleCardSchema = z.object({
  listingId: catalogId,
  offerId: catalogId,
  title: z.string(),
  image: imagePath,
  imageAlt: z.string(),
  grade,
  bundleType,
  currency: z.literal("GBP"),
  quantity,
  unitPrice: money,
  totalPrice: money,
  stock: z.number().int().positive(),
  shippingIncluded: z.boolean(),
  supplier: z.string().optional(),
});

const compositionSchema = z.object({
  category: z.string(),
  brand: z.string(),
  quantity,
  grade,
  sizes: z.array(z.string()),
  materials: z.array(z.string()),
  colors: z.array(z.string()),
  styles: z.array(z.string()),
  eras: z.array(z.string()),
  description: z.string(),
});

const listingFactsSchema = z.object({
  department: z.string().optional(),
  category: z.string().optional(),
  categories: z.array(z.string()).optional(),
  brands: z.array(z.string()).optional(),
  materials: z.array(z.string()).optional(),
  colors: z.array(z.string()).optional(),
});

const gradeMixSchema = z.partialRecord(grade, z.number().min(0).max(100)).optional();

export const searchBundlesOutput = z.object({
  bundles: z.array(bundleCardSchema).max(4),
  total: z.number().int().nonnegative(),
  matchMethod: z.enum(["semantic", "keyword", "filters"]),
  brief: searchBundlesInput,
});

export const bundleDetailsOutput = z.object({
  bundle: bundleCardSchema.nullable(),
  details: z.object({
    description: z.string(),
    condition: z.string(),
    composition: z.array(compositionSchema),
    compositionQuantity: quantity.describe("Base offer quantity described by the composition, which can differ from the selected offer."),
    sizes: z.array(z.string()),
    shipTo: z.array(country),
    listingFacts: listingFactsSchema.optional().describe("Facts shared by the listing's offers."),
    gradeMix: gradeMixSchema.describe("Listing-level grade percentages, not exact counts for the selected offer."),
  }).optional(),
  message: z.string().optional(),
});

export type SearchBundlesInput = z.infer<typeof searchBundlesInput>;
export type BundleDetailsInput = z.infer<typeof bundleDetailsInput>;
export type BundleCard = z.infer<typeof bundleCardSchema>;
export type SearchBundlesOutput = z.infer<typeof searchBundlesOutput>;
export type BundleDetailsOutput = z.infer<typeof bundleDetailsOutput>;

const offerRecord = z.object({
  id: catalogId,
  quantity,
  unit: money,
  price: money,
  stock: z.number().int().nonnegative(),
});

const lotRecord = z.object({
  ...listingFactsSchema.shape,
  id: catalogId,
  title: z.string(),
  image: z.string().transform((value) => value.startsWith("catalog/") ? "/" + value : value).pipe(imagePath),
  imageAlt: z.string(),
  grade,
  bundleType,
  currency: z.literal("GBP"),
  quantity,
  shippingIncluded: z.boolean(),
  supplier: z.string().optional(),
  status: z.enum(["active", "sold_out", "inactive"]),
  variants: z.array(offerRecord),
  description: z.string(),
  condition: z.string(),
  gradeMix: gradeMixSchema,
  composition: z.array(compositionSchema),
  sizes: z.array(z.string()),
  shipTo: z.array(country),
});

const searchRecord = z.object({
  items: z.array(z.object({ id: catalogId, matchedOfferId: catalogId })),
  total: z.number().int().nonnegative(),
});

type CatalogConnection = { url: string; key: string };
type Lot = z.infer<typeof lotRecord>;
type Offer = z.infer<typeof offerRecord>;

function catalogConnection(): CatalogConnection {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) throw new Error("The Fleek catalog is not configured.");
  return { url, key };
}

async function postJson(
  connection: CatalogConnection,
  path: string,
  body: object,
  options: { timeoutMs?: number; headers?: Record<string, string> } = {},
): Promise<unknown> {
  const response = await fetch(new URL(path, connection.url), {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: connection.key, ...options.headers },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(options.timeoutMs ?? 5_000),
  });

  if (!response.ok) throw new Error("The Fleek catalog could not complete the request.");
  return response.json();
}

async function queryEmbedding(connection: CatalogConnection, query: string): Promise<number[] | null> {
  const token = process.env.FLEEK_EMBED_TOKEN?.trim();
  if (!query || !token) return null;

  try {
    const result = await postJson(connection, "/functions/v1/fleek-embed", {
      texts: [query.toLowerCase()],
    }, { timeoutMs: 2_500, headers: { "x-fleek-embed-token": token } });
    const parsed = z.object({ embeddings: z.array(z.array(z.number()).length(384)).length(1) }).safeParse(result);
    return parsed.success ? parsed.data.embeddings[0] : null;
  } catch {
    return null;
  }
}

async function fetchLot(connection: CatalogConnection, listingId: string) {
  const result = await postJson(connection, "/rest/v1/rpc/fleek_catalog_lot", { listing_id: listingId });
  const parsed = lotRecord.nullable().safeParse(result);
  if (!parsed.success || (parsed.data && parsed.data.id !== listingId)) {
    throw new Error("The Fleek catalog returned invalid listing details.");
  }
  return parsed.data;
}

function bundleCard(lot: Lot, offer: Offer): BundleCard {
  return {
    listingId: lot.id,
    offerId: offer.id,
    title: lot.title,
    image: lot.image,
    imageAlt: lot.imageAlt,
    grade: lot.grade,
    bundleType: lot.bundleType,
    currency: lot.currency,
    quantity: offer.quantity,
    unitPrice: offer.unit,
    totalPrice: offer.price,
    stock: offer.stock,
    shippingIncluded: lot.shippingIncluded,
    supplier: lot.supplier,
  };
}

function matchesBrief(lot: Lot, offer: Offer, brief: SearchBundlesInput) {
  return lot.status === "active" && offer.stock > 0 &&
    (!brief.grade || lot.grade === brief.grade) &&
    (!brief.bundleType || lot.bundleType === brief.bundleType) &&
    (!brief.shipTo || lot.shipTo.includes(brief.shipTo)) &&
    (brief.exactQuantity === undefined || offer.quantity === brief.exactQuantity) &&
    (brief.minQuantity === undefined || offer.quantity >= brief.minQuantity) &&
    (brief.maxQuantity === undefined || offer.quantity <= brief.maxQuantity) &&
    (brief.unitMax === undefined || offer.unit <= brief.unitMax) &&
    (brief.totalMax === undefined || offer.price <= brief.totalMax);
}

export async function searchBundles(args: SearchBundlesInput): Promise<SearchBundlesOutput> {
  const brief = searchBundlesInput.parse(args);
  const { query, ...criteria } = brief;
  const connection = catalogConnection();
  const embedding = await queryEmbedding(connection, query);
  const result = await postJson(connection, "/rest/v1/rpc/fleek_catalog_semantic_search", {
    query,
    query_embedding: embedding ? JSON.stringify(embedding) : null,
    criteria,
    filters: {},
    page: 1,
  });

  const parsed = searchRecord.safeParse(result);
  if (!parsed.success) throw new Error("The Fleek catalog returned invalid search results.");

  const verified = await Promise.all(parsed.data.items.slice(0, 4).map(async ({ id, matchedOfferId }) => {
    const lot = await fetchLot(connection, id);
    const offer = lot?.variants.find((variant) => variant.id === matchedOfferId);
    return lot && offer && matchesBrief(lot, offer, brief) ? bundleCard(lot, offer) : null;
  }));

  const bundles = verified.filter((bundle): bundle is BundleCard => bundle !== null);
  return {
    bundles,
    total: parsed.data.total - (verified.length - bundles.length),
    matchMethod: embedding ? "semantic" : query ? "keyword" : "filters",
    brief,
  };
}

export async function getBundleDetails(args: BundleDetailsInput): Promise<BundleDetailsOutput> {
  const { listingId, offerId } = bundleDetailsInput.parse(args);
  const lot = await fetchLot(catalogConnection(), listingId);
  if (!lot || lot.status !== "active") {
    return { bundle: null, message: "This listing is no longer available." };
  }

  const offer = lot.variants.find((variant) => variant.stock > 0 && (!offerId || variant.id === offerId));
  if (!offer) {
    return { bundle: null, message: offerId ? "This offer is no longer available." : "This listing is sold out." };
  }

  const { department, category, categories, brands, materials, colors, gradeMix } = lot;
  return {
    bundle: bundleCard(lot, offer),
    details: {
      description: lot.description,
      condition: lot.condition,
      composition: lot.composition,
      compositionQuantity: lot.quantity,
      sizes: lot.sizes,
      shipTo: lot.shipTo,
      listingFacts: { department, category, categories, brands, materials, colors },
      gradeMix,
    },
  };
}
