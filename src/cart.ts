import { z } from "zod";
import { catalogId, getBundleDetails } from "./catalog.js";

const cartLine = z.strictObject({
  listingId: catalogId,
  offerId: catalogId,
  bundles: z.number().int().min(1).max(99)
    .describe("Desired total number of wholesale bundles for this exact offer, in stock and at most 99."),
});

const cartSchema = z.array(cartLine).max(10).refine(
  (cart) => new Set(cart.map(({ listingId, offerId }) => `${listingId}/${offerId}`)).size === cart.length,
  { message: "Include each exact offer only once in the preview cart." },
);

export type CartLine = z.infer<typeof cartLine>;

export const addToCartInput = cartLine.extend({
  cart: cartSchema.optional().describe("Copy the complete latest preview cart. Omit it to start a new cart."),
});

export const addToCartOutput = z.object({ cart: cartSchema });

export const checkoutInput = z.strictObject({
  cart: cartSchema.describe("The complete latest non-empty preview cart."),
});

export const checkoutOutput = z.object({
  checkoutUrl: z.string().url(),
  bundleCount: z.number().int().positive(),
});

async function verifyStock({ listingId, offerId, bundles }: CartLine) {
  const result = await getBundleDetails({ listingId, offerId });
  if (!result.bundle) throw new Error(result.message ?? "This offer is no longer available.");
  if (result.bundle.stock < bundles) {
    throw new Error(`Only ${result.bundle.stock} bundles of ${result.bundle.title} are available.`);
  }
}

export async function addToCart(args: z.infer<typeof addToCartInput>) {
  const { cart = [], ...item } = addToCartInput.parse(args);
  const existing = cart.findIndex(({ listingId, offerId }) =>
    listingId === item.listingId && offerId === item.offerId,
  );
  const updatedCart = existing < 0
    ? [...cart, item]
    : cart.map((line, index) => index === existing ? item : line);

  const validatedCart = cartSchema.parse(updatedCart);
  await verifyStock(item);
  return { cart: validatedCart };
}

export async function previewCheckout(args: z.infer<typeof checkoutInput>, storefrontOrigin?: string) {
  const { cart } = checkoutInput.parse(args);
  if (!cart.length) throw new Error("Add a bundle to the preview cart first.");
  if (!storefrontOrigin) throw new Error("Preview checkout is unavailable because the storefront is not configured.");

  await Promise.all(cart.map(verifyStock));
  const destination = new URL("/checkout", storefrontOrigin);
  destination.searchParams.set("cart", JSON.stringify(cart));
  return {
    checkoutUrl: destination.href,
    bundleCount: cart.reduce((count, line) => count + line.bundles, 0),
  };
}
