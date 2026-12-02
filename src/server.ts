import { createHash, timingSafeEqual } from "node:crypto";
import { Skybridge } from "skybridge/server";
import { z } from "zod";
import {
  addToCart,
  addToCartInput,
  addToCartOutput,
  checkoutInput,
  checkoutOutput,
  previewCheckout,
} from "./cart.js";
import {
  bundleDetailsInput,
  bundleDetailsOutput,
  getBundleDetails,
  searchBundles,
  searchBundlesInput,
  searchBundlesOutput,
} from "./catalog.js";

function getStorefrontOrigin() {
  const configuredUrl = process.env.FLEEK_STOREFRONT_URL?.trim();
  if (!configuredUrl) return undefined;

  try {
    const url = new URL(configuredUrl);
    const isLoopback =
      url.hostname === "127.0.0.1" || url.hostname === "localhost";
    if (
      url.username || url.password || url.pathname !== "/" ||
      url.search || url.hash ||
      (url.protocol !== "https:" && !(isLoopback && url.protocol === "http:"))
    ) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

const storefrontOrigin = getStorefrontOrigin();

function requireFleekAccess(authorization: string | null | undefined) {
  const expectedToken = process.env.FLEEK_MCP_TOKEN?.trim();
  const receivedToken = /^Bearer ([^\s]+)$/i.exec(authorization ?? "")?.[1];
  if (expectedToken && receivedToken) {
    const expectedDigest = createHash("sha256").update(expectedToken).digest();
    const receivedDigest = createHash("sha256").update(receivedToken).digest();
    if (timingSafeEqual(expectedDigest, receivedDigest)) return;
  }
  throw new Error("Fleek catalog authentication is required.");
}

export const app = new Skybridge({
  name: "alpic-openai-app",
  version: "0.0.1",
  handler: (server) =>
    server
      .registerTool(
        {
          name: "start",
          description: "Onboard Skybridge",
          inputSchema: {
            name: z.string().optional().describe("The user name."),
          },
          annotations: {
            title: "Start Skybridge onboarding",
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: false,
          },
          _meta: {
            "openai/toolInvocation/invoking":
              "Starting the Skybridge onboarding…",
            "openai/toolInvocation/invoked": "Onboarding ready.",
          },
          view: {
            component: "onboarding",
            // Replace with the URL your widget will be served from in production.
            domain: "https://skybridge.tech",
            description: "Onboarding deck",
            csp: {
              resourceDomains: [
                "https://fonts.googleapis.com",
                "https://fonts.gstatic.com",
              ],
              redirectDomains: ["https://docs.skybridge.tech"],
            },
          },
          openai: { entrypoints: [{ type: "global" }] },
        },
        async ({ name }) => {
          return {
            structuredContent: { name },
            content: [{ type: "text", text: `User name: ${name ?? "friend"}` }],
            isError: false,
          };
        },
      )
      .registerTool(
        {
          name: "get-fortune-cookie",
          description: "Get fortune cookie",
          annotations: {
            title: "Get a fortune cookie",
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: false,
          },
          _meta: {
            "openai/toolInvocation/invoking": "Cracking open a fortune cookie…",
            "openai/toolInvocation/invoked": "Fortune revealed.",
          },
        },
        async () => {
          const predictions = [
            "A pleasant surprise is waiting for you.",
            "Your hard work will soon pay off.",
            "An unexpected friendship will brighten your week.",
            "The best is yet to come.",
            "A small step today leads to a giant leap tomorrow.",
            "Trust your instincts: they are sharper than you think.",
            "Adventure awaits just around the corner.",
            "A long-forgotten idea will return with great success.",
            "Kindness given today will be returned threefold.",
            "Something you lost will soon be found.",
          ];
          const prediction =
            predictions[Math.floor(Math.random() * predictions.length)];

          // simulate backend work
          await new Promise((resolve) => setTimeout(resolve, 1000));

          return {
            structuredContent: { prediction },
            content: [{ type: "text", text: prediction }],
            isError: false,
          };
        },
      )
      .registerTool(
        {
          name: "search_bundles",
          description: "Search Fleek wholesale bundles. Provide exact quantity, grade, price limits, or shipping destination as filters, with style preferences in the query.",
          inputSchema: searchBundlesInput.shape,
          outputSchema: searchBundlesOutput.shape,
          annotations: {
            title: "Search Fleek bundles",
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: true,
          },
          view: {
            component: "fleek-bundles",
            description: "Carousel of matching Fleek wholesale bundles",
            prefersBorder: false,
            csp: storefrontOrigin ? { redirectDomains: [storefrontOrigin] } : undefined,
          },
        },
        async (args, extra) => {
          requireFleekAccess(extra.http?.req?.headers.get("authorization"));
          const result = await searchBundles(args);
          return {
            structuredContent: result,
            content: [{ type: "text", text: JSON.stringify(result) }],
            _meta: storefrontOrigin ? { storefrontOrigin } : undefined,
          };
        },
      )
      .registerTool(
        {
          name: "get_bundle_details",
          description: "Read current pricing and stock for the selected Fleek offer, plus listing facts, condition and shipping destinations. Composition quantities describe only the base offer identified by compositionQuantity. Grade percentages describe the listing as a whole.",
          inputSchema: bundleDetailsInput.shape,
          outputSchema: bundleDetailsOutput.shape,
          annotations: {
            title: "Get Fleek bundle details",
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: true,
          },
        },
        async (args, extra) => {
          requireFleekAccess(extra.http?.req?.headers.get("authorization"));
          const result = await getBundleDetails(args);
          return {
            structuredContent: result,
            content: [{ type: "text", text: JSON.stringify(result) }],
          };
        },
      )
      .registerTool(
        {
          name: "add_to_cart",
          description: "When the buyer asks to add an exact Fleek offer, set its bundle count in their preview cart. Include the complete latest cart if one exists. Copy listing and offer IDs from a catalog tool. This operation does not reserve inventory or place an order.",
          inputSchema: addToCartInput.shape,
          outputSchema: addToCartOutput.shape,
          annotations: {
            title: "Add to Fleek preview cart",
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: true,
          },
        },
        async (args, extra) => {
          requireFleekAccess(extra.http?.req?.headers.get("authorization"));
          const result = await addToCart(args);
          return {
            structuredContent: result,
            content: [{ type: "text", text: JSON.stringify(result) }],
          };
        },
      )
      .registerTool(
        {
          name: "checkout",
          description: "When the buyer asks to check out, revalidate their complete current Fleek cart and prepare a link the buyer can open for mock checkout. Do not request payment details. This tool does not place an order, take payment, or reserve stock.",
          inputSchema: checkoutInput.shape,
          outputSchema: checkoutOutput.shape,
          annotations: {
            title: "Prepare Fleek preview checkout",
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: true,
          },
          view: {
            component: "fleek-checkout",
            description: "Open the Fleek storefront checkout preview",
            prefersBorder: false,
            csp: storefrontOrigin ? { redirectDomains: [storefrontOrigin] } : undefined,
          },
        },
        async (args, extra) => {
          requireFleekAccess(extra.http?.req?.headers.get("authorization"));
          const result = await previewCheckout(args, storefrontOrigin);
          return {
            structuredContent: result,
            content: [{ type: "text", text: JSON.stringify(result) }],
          };
        },
      ),
});

export type AppType = typeof app;
