import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useOpenExternal, useUser, useViewState } from "skybridge/web";
import type { CartLine } from "../cart.js";
import type { BundleCard, BundleDetailsOutput } from "../catalog.js";
import { useCallTool, useToolInfo } from "../helpers.js";
import "./fleek-bundles.css";

const twoCardWidth = 480;

function imageUrl(image: string) {
  if (!/^\/catalog\/catalog-\d{2}\.webp$/.test(image)) return undefined;
  const serverUrl = window.skybridge?.serverUrl;
  return serverUrl ? `${serverUrl.replace(/\/$/, "")}/assets${image}` : undefined;
}

function BundleCarousel({
  bundles,
  money,
  onSelect,
}: {
  bundles: BundleCard[];
  money: Intl.NumberFormat;
  onSelect: (bundle: BundleCard) => void;
}) {
  const railId = useId();
  const carousel = useRef<HTMLElement>(null);
  const [slots, setSlots] = useState(1);
  const [active, setActive] = useState(0);
  const count = Math.min(slots, bundles.length);
  const lastStart = bundles.length - count;
  const start = Math.min(active, lastStart);
  const pageable = lastStart > 0;
  const offset = start / count;

  useEffect(() => {
    const surface = carousel.current;
    if (!surface) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSlots(entry.contentRect.width >= twoCardWidth ? 2 : 1);
    });
    observer.observe(surface);
    return () => observer.disconnect();
  }, []);

  function step(direction: -1 | 1) {
    setActive((current) => Math.max(0, Math.min(lastStart, Math.min(current, lastStart) + direction)));
  }

  function navigateWithArrow(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  }

  return (
    <section
      ref={carousel}
      className="fleek-bundles-carousel"
      aria-label="Matching wholesale bundles"
      aria-roledescription="carousel"
    >
      <div className="fleek-bundles-viewport" data-count={count}>
        {pageable && (
          <button
            className="fleek-bundles-nav fleek-bundles-nav-previous"
            type="button"
            aria-controls={railId}
            aria-label="Previous bundle"
            aria-disabled={start === 0}
            onKeyDown={navigateWithArrow}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
        )}
        <ul
          id={railId}
          className="fleek-bundles-rail"
          style={{ transform: `translateX(calc(${-100 * offset}% - ${offset} * var(--fleek-card-gap)))` }}
          role="list"
          aria-label="Bundles"
          aria-live="polite"
        >
          {bundles.map((bundle, index) => {
            const visible = index >= start && index < start + count;
            const src = imageUrl(bundle.image);
            const stock = bundle.stock === 1 ? "1 bundle available" : `${bundle.stock} bundles available`;
            return (
              <li key={`${bundle.listingId}/${bundle.offerId}`} className="fleek-bundles-card" inert={!visible} aria-hidden={!visible}>
                <button
                  className="fleek-bundles-card-button"
                  type="button"
                  aria-label={`View ${bundle.title}, ${bundle.quantity} pieces`}
                  onClick={() => onSelect(bundle)}
                >
                  <span className="fleek-bundles-photo">
                    {src && <img src={src} alt={bundle.imageAlt} width={320} height={240} />}
                  </span>
                  <span className="fleek-bundles-info">
                    <span className="fleek-bundles-title">{bundle.title}</span>
                    <span className="fleek-bundles-facts">
                      {bundle.quantity} pieces · Grade {bundle.grade} · {bundle.bundleType}
                    </span>
                    <span className="fleek-bundles-price">
                      <strong>{money.format(bundle.totalPrice)}</strong>{" "}
                      <span>· {money.format(bundle.unitPrice)} per piece</span>
                    </span>
                    <span className="fleek-bundles-facts">
                      {stock}{bundle.shippingIncluded ? " · Shipping included" : ""}
                    </span>
                    <span className="fleek-bundles-open">
                      View bundle <ArrowRight size={15} aria-hidden="true" />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {pageable && (
          <button
            className="fleek-bundles-nav fleek-bundles-nav-next"
            type="button"
            aria-controls={railId}
            aria-label="Next bundle"
            aria-disabled={start === lastStart}
            onKeyDown={navigateWithArrow}
            onClick={() => step(1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

type Selection = { card: BundleCard; result?: BundleDetailsOutput; error?: string };

function CartBundle({
  selection,
  money,
  storefrontOrigin,
  previousCount,
  adding,
  onAdd,
  onBack,
}: {
  selection: Selection;
  money: Intl.NumberFormat;
  storefrontOrigin?: string;
  previousCount?: number;
  adding: boolean;
  onAdd: (item: CartLine) => Promise<void>;
  onBack: () => void;
}) {
  const openExternal = useOpenExternal();
  const heading = useRef<HTMLHeadingElement>(null);
  const [quantity, setQuantity] = useState(String(previousCount ?? 1));
  const bundle = selection.result?.bundle;
  const details = selection.result?.details;
  const src = imageUrl(selection.card.image);
  const max = Math.min(bundle?.stock ?? 0, 99);
  const count = Number(quantity);
  const productUrl = storefrontOrigin
    ? `${storefrontOrigin}/products/${encodeURIComponent(selection.card.listingId)}?offer=${encodeURIComponent(selection.card.offerId)}`
    : undefined;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="fleek-bundle-detail" aria-label="Selected offer">
      <button className="fleek-bundles-open" type="button" onClick={onBack}>
        <ChevronLeft size={16} aria-hidden="true" /> Back to results
      </button>
      <div className="fleek-bundle-detail-grid">
        {src && <img className="fleek-bundle-detail-image" src={src} alt={selection.card.imageAlt} width={320} height={240} />}
        <div className="fleek-bundle-detail-info">
          <h2 ref={heading} tabIndex={-1}>{selection.card.title}</h2>
          {bundle && (
            <>
              <p className="fleek-bundles-facts">
                {bundle.quantity} pieces per bundle · Grade {bundle.grade} · {bundle.bundleType}
              </p>
              <p>{money.format(bundle.totalPrice)} per bundle · {money.format(bundle.unitPrice)} per piece</p>
              <p className="fleek-bundles-facts">
                {bundle.stock} {bundle.stock === 1 ? "bundle" : "bundles"} available
                {bundle.shippingIncluded ? " · Shipping included" : ""}
              </p>
              {details?.description && <p className="fleek-bundle-description">{details.description}</p>}
              <form
                className="fleek-bundle-actions"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!adding && Number.isInteger(count) && count >= 1 && count <= max) {
                    void onAdd({ listingId: bundle.listingId, offerId: bundle.offerId, bundles: count });
                  }
                }}
              >
                <label className="fleek-bundle-quantity">
                  Bundles
                  <input type="number" min={1} max={max} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                </label>
                <button className="fleek-bundle-action" type="submit" disabled={adding}>
                  {adding ? "Adding…" : previousCount ? "Update cart" : "Add to cart"}
                </button>
              </form>
            </>
          )}
          {selection.error && <p role="alert">{selection.error}</p>}
          {!selection.result && !selection.error && <p role="status">Checking this offer…</p>}
          {productUrl && (
            <button className="fleek-bundles-open" type="button" onClick={() => openExternal(productUrl, { redirectUrl: false })}>
              View on storefront <ExternalLink size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function toolError(result: { content?: Array<{ type: string; text?: string }> }, fallback: string) {
  const message = result.content?.find((entry) => entry.type === "text")?.text;
  return message || fallback;
}

export default function FleekBundles() {
  const { output, responseMetadata } = useToolInfo<"search_bundles">();
  const { locale, theme } = useUser();
  const openExternal = useOpenExternal();
  const { callToolAsync: fetchDetails } = useCallTool("get_bundle_details");
  const { callToolAsync: addToCart, isPending: adding } = useCallTool("add_to_cart");
  const { callToolAsync: checkout, isPending: checkingOut } = useCallTool("checkout");
  const [{ cart }, setCart] = useViewState<{ cart: CartLine[] }>({ cart: [] });
  const [selected, setSelected] = useState<Selection>();
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const [checkoutUrl, setCheckoutUrl] = useState<string>();
  const returnFocus = useRef<HTMLElement | null>(null);
  const storefrontOrigin = typeof responseMetadata?.storefrontOrigin === "string"
    ? responseMetadata.storefrontOrigin
    : undefined;
  const money = new Intl.NumberFormat(locale || "en-GB", { style: "currency", currency: "GBP" });
  const bundleCount = cart.reduce((total, line) => total + line.bundles, 0);

  async function viewOffer(card: BundleCard) {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const pending = { card };
    setSelected(pending);
    setFeedback(undefined);
    const args = { listingId: card.listingId, offerId: card.offerId };
    const fallback = "We couldn’t check this offer. Go back to the results and try again.";
    const result = await fetchDetails(args).catch(() => undefined);
    const details = result?.structuredContent;
    setSelected((current) => current === pending ? {
      card,
      result: details,
      error: details?.bundle ? undefined : details?.message ?? (result ? toolError(result, fallback) : fallback),
    } : current);
  }

  function closeOffer() {
    setSelected(undefined);
    requestAnimationFrame(() => returnFocus.current?.focus());
  }

  async function addOffer(item: CartLine) {
    setFeedback(undefined);
    const result = await addToCart({ ...item, cart }).catch(() => undefined);
    if (result?.structuredContent && !result.isError) {
      setCart({ cart: result.structuredContent.cart });
      setCheckoutUrl(undefined);
      setFeedback({ message: "Preview cart updated." });
    } else {
      const fallback = "We couldn’t update your preview cart. Try again.";
      setFeedback({ message: result ? toolError(result, fallback) : fallback, error: true });
    }
  }

  async function openCheckout() {
    if (checkoutUrl) {
      openExternal(checkoutUrl, { redirectUrl: false });
      return;
    }

    setFeedback(undefined);
    const result = await checkout({ cart }).catch(() => undefined);
    if (result?.structuredContent && !result.isError) {
      const url = result.structuredContent.checkoutUrl;
      setCheckoutUrl(url);
      openExternal(url, { redirectUrl: false });
    } else {
      const fallback = "We couldn’t prepare preview checkout. Try again.";
      setFeedback({ message: result ? toolError(result, fallback) : fallback, error: true });
    }
  }

  if (!output) return null;

  return (
    <div className="fleek-bundles-widget" data-theme={theme} dir="ltr">
      {output.bundles.length > 0 ? (
        <div hidden={Boolean(selected)}>
          <BundleCarousel bundles={output.bundles} money={money} onSelect={(card) => void viewOffer(card)} />
        </div>
      ) : (
        <p className="fleek-bundles-facts">No matching bundles.</p>
      )}
      {selected && (
        <CartBundle
          key={`${selected.card.listingId}/${selected.card.offerId}`}
          selection={selected}
          money={money}
          storefrontOrigin={storefrontOrigin}
          previousCount={cart.find((line) => line.listingId === selected.card.listingId && line.offerId === selected.card.offerId)?.bundles}
          adding={adding || checkingOut}
          onAdd={addOffer}
          onBack={closeOffer}
        />
      )}
      {feedback && <p className="fleek-bundle-feedback" role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
      {bundleCount > 0 && (
        <div className="fleek-bundle-cart" aria-label="Preview cart">
          <span>{bundleCount} {bundleCount === 1 ? "bundle" : "bundles"} in preview cart</span>
          {storefrontOrigin ? (
            <button className="fleek-bundle-action" type="button" onClick={() => void openCheckout()} disabled={adding || checkingOut}>
              {checkingOut ? "Checking cart…" : checkoutUrl ? "Open preview checkout" : "Checkout"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <span className="fleek-bundles-facts">Checkout preview unavailable</span>
          )}
        </div>
      )}
    </div>
  );
}
