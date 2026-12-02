import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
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
type CartOffer = Pick<BundleCard, "title" | "quantity" | "grade" | "totalPrice"> & { sizes?: string[] };
type CartViewState = { cart: CartLine[]; offers?: Record<string, CartOffer> };

function offerKey(line: Pick<CartLine, "listingId" | "offerId">) {
  return `${line.listingId}/${line.offerId}`;
}

function cartOffer({ title, quantity, grade, totalPrice }: BundleCard, sizes?: string[]): CartOffer {
  return { title, quantity, grade, totalPrice, sizes };
}

const bundleNotes: Record<BundleCard["bundleType"], string> = {
  Exact: "The listing describes a specific bundle. The demo photo is illustrative.",
  Representative: "The demo photo is illustrative. The pieces you receive may vary within the listed selection.",
  Handpick: "The demo photo is illustrative. The pieces are selected during handpick.",
};

function BundleAbout({ bundle, details, locale }: {
  bundle: BundleCard;
  details: NonNullable<BundleDetailsOutput["details"]>;
  locale: string;
}) {
  const listingFacts = details.listingFacts;
  const facts = [
    ["Department", listingFacts?.department],
    ["Category", listingFacts?.categories?.join(", ") || listingFacts?.category],
    ["Brands", listingFacts?.brands?.join(", ")],
    ["Sizes", details.sizes.join(", ")],
    ["Materials", listingFacts?.materials?.join(", ")],
    ["Colors", listingFacts?.colors?.join(", ")],
  ].filter(([, value]) => value);

  const gradeMix = Object.entries(details.gradeMix ?? {}).filter(([, share]) => share > 0);
  const gradeMixListed = gradeMix.reduce((sum, [, share]) => sum + share, 0) === 100;
  const gradeFormat = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const countryName = new Intl.DisplayNames([locale], { type: "region" });
  const destinations = details.shipTo.map((country) => countryName.of(country) ?? country);
  const baseSelected = details.compositionQuantity === bundle.quantity;
  const showComposition = baseSelected && details.composition.length > 0 &&
    details.composition.reduce((total, item) => total + item.quantity, 0) === bundle.quantity;

  return (
    <section className="fleek-bundle-about" aria-label="About this bundle">
      <h3>About this bundle</h3>
      {bundle.supplier && <p className="fleek-bundles-facts">Listed by {bundle.supplier}</p>}
      {details.description && (
        <>
          {!baseSelected && <p className="fleek-bundles-facts">Listing description for the {details.compositionQuantity}-piece base bundle.</p>}
          <p className="fleek-bundle-description">{details.description}</p>
        </>
      )}
      {facts.length > 0 && (
        <dl className="fleek-bundle-facts-grid">
          {facts.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
      <p className="fleek-bundles-facts">{bundleNotes[bundle.bundleType]}</p>
      <div className="fleek-bundle-disclosures">
        <details>
          <summary><span>Condition</span><ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="fleek-bundle-disclosure-content">
            <p>Grade {bundle.grade}{details.condition ? ` · ${details.condition}` : ""}</p>
            {gradeMixListed && (
              <p className="fleek-bundles-facts">
                Listing grade mix · {gradeMix.map(([grade, share]) => `${gradeFormat.format(share / 100)} Grade ${grade}`).join(" · ")}
              </p>
            )}
          </div>
        </details>
        {showComposition && (
          <details>
            <summary><span>{bundle.bundleType === "Exact" ? "Bundle composition" : "Listed composition"}</span><ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="fleek-bundle-disclosure-content">
              <ul className="fleek-bundle-composition">
                {details.composition.map(({ quantity, brand, category, grade }, index) => (
                  <li key={`${brand}/${category}/${index}`}>{quantity} {quantity === 1 ? "piece" : "pieces"} · {brand} · {category} · Grade {grade}</li>
                ))}
              </ul>
            </div>
          </details>
        )}
        <details>
          <summary><span>Shipping</span><span className="fleek-bundles-facts">{bundle.shippingIncluded ? "Included" : "Separate"}</span><ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="fleek-bundle-disclosure-content">
            <p>{bundle.shippingIncluded ? "Shipping is included in the listed price." : "Shipping is separate from the listed price."}</p>
            <p className="fleek-bundles-facts">{destinations.length ? `Ships to ${destinations.join(", ")}.` : "Destinations are not listed."}</p>
          </div>
        </details>
      </div>
    </section>
  );
}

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
  onAdd: (item: CartLine, offer: CartOffer) => Promise<void>;
  onBack: () => void;
}) {
  const openExternal = useOpenExternal();
  const heading = useRef<HTMLHeadingElement>(null);
  const [quantity, setQuantity] = useState(String(previousCount ?? 1));
  const bundle = selection.result?.bundle;
  const details = selection.result?.details;
  const photo = bundle ?? selection.card;
  const src = imageUrl(photo.image);
  const max = Math.min(bundle?.stock ?? 0, 99);
  const count = Number(quantity);
  const productUrl = storefrontOrigin
    ? `${storefrontOrigin}/products/${encodeURIComponent(selection.card.listingId)}?offer=${encodeURIComponent(selection.card.offerId)}`
    : undefined;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    setQuantity(String(previousCount ?? 1));
  }, [previousCount]);

  return (
    <section className="fleek-bundle-detail" aria-label="Selected offer">
      <button className="fleek-bundles-open" type="button" onClick={onBack}>
        <ChevronLeft size={16} aria-hidden="true" /> Back to results
      </button>
      <div className="fleek-bundle-detail-grid">
        {src && <img className="fleek-bundle-detail-image" src={src} alt={photo.imageAlt} width={320} height={240} />}
        <div className="fleek-bundle-detail-info">
          <h2 ref={heading} tabIndex={-1}>{photo.title}</h2>
          {bundle && (
            <>
              <p className="fleek-bundle-detail-price"><strong>{money.format(bundle.unitPrice)}</strong> per piece</p>
              <p>{money.format(bundle.totalPrice)} per bundle · {bundle.quantity} pieces</p>
              <p className="fleek-bundles-facts">
                Grade {bundle.grade} · {bundle.bundleType} · {bundle.stock} {bundle.stock === 1 ? "bundle" : "bundles"} available
              </p>
              <form
                className="fleek-bundle-actions"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!adding && Number.isInteger(count) && count >= 1 && count <= max) {
                    void onAdd({ listingId: bundle.listingId, offerId: bundle.offerId, bundles: count }, cartOffer(bundle, details?.sizes));
                  }
                }}
              >
                <label className="fleek-bundle-quantity">
                  Bundles
                  <input type="number" min={1} max={max} required value={quantity} disabled={adding} onChange={(event) => setQuantity(event.target.value)} />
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
      {bundle && details && <BundleAbout bundle={bundle} details={details} locale={money.resolvedOptions().locale} />}
    </section>
  );
}

function CartLineItem({ line, offer, money, busy, onUpdate, onRemove }: {
  line: CartLine;
  offer?: CartOffer;
  money: Intl.NumberFormat;
  busy: boolean;
  onUpdate: (item: CartLine) => Promise<void>;
  onRemove: () => void;
}) {
  const [quantity, setQuantity] = useState(String(line.bundles));
  const count = Number(quantity);
  const title = offer?.title ?? line.offerId;

  return (
    <li className="fleek-cart-line">
      <div className="fleek-cart-line-offer">
        <h3>{title}</h3>
        {offer && (
          <>
            <p className="fleek-bundles-facts">{offer.quantity} pieces per bundle · Grade {offer.grade}</p>
            {Boolean(offer.sizes?.length) && <p className="fleek-bundles-facts">Sizes {offer.sizes?.join(", ")}</p>}
            <p className="fleek-bundles-facts">{money.format(offer.totalPrice)} per bundle</p>
          </>
        )}
      </div>
      <strong className="fleek-cart-line-total">{offer ? money.format(offer.totalPrice * line.bundles) : "Price pending"}</strong>
      <div className="fleek-cart-line-controls">
        <form className="fleek-cart-line-controls" onSubmit={(event) => {
          event.preventDefault();
          if (!busy && Number.isInteger(count) && count >= 1 && count <= 99 && count !== line.bundles) {
            void onUpdate({ ...line, bundles: count });
          }
        }}>
          <label className="fleek-bundle-quantity">
            Bundles
            <input
              type="number"
              min={1}
              max={99}
              value={quantity}
              required
              aria-label={`Bundles for ${title}`}
              disabled={busy}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          <button className="fleek-bundles-open" type="submit" aria-label={`Update bundles for ${title}`} disabled={busy || !Number.isInteger(count) || count < 1 || count > 99 || count === line.bundles}>
            Update
          </button>
        </form>
        <button className="fleek-bundles-open" type="button" aria-label={`Remove ${title}`} onClick={onRemove} disabled={busy}>
          Remove
        </button>
      </div>
    </li>
  );
}

function CartPanel({ lines, money, busy, checkingOut, checkoutReady, checkoutAvailable, onBack, onUpdate, onRemove, onCheckout }: {
  lines: { line: CartLine; offer?: CartOffer }[];
  money: Intl.NumberFormat;
  busy: boolean;
  checkingOut: boolean;
  checkoutReady: boolean;
  checkoutAvailable: boolean;
  onBack: () => void;
  onUpdate: (item: CartLine) => Promise<void>;
  onRemove: (item: CartLine) => void;
  onCheckout: () => Promise<void>;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const subtotal = lines.every(({ offer }) => offer)
    ? lines.reduce((total, { line, offer }) => total + (offer?.totalPrice ?? 0) * line.bundles, 0)
    : undefined;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="fleek-cart-panel" aria-label="Cart">
      <button className="fleek-bundles-open" type="button" onClick={onBack}>
        <ChevronLeft size={16} aria-hidden="true" /> Keep browsing
      </button>
      <h2 ref={heading} tabIndex={-1}>Your cart</h2>
      {lines.length > 0 ? (
        <>
          <ul className="fleek-cart-list" aria-label="Cart contents" role="list">
            {lines.map(({ line, offer }) => (
              <CartLineItem key={offerKey(line)} line={line} offer={offer} money={money} busy={busy} onUpdate={onUpdate} onRemove={() => {
                onRemove(line);
                heading.current?.focus();
              }} />
            ))}
          </ul>
          <div className="fleek-cart-subtotal">
            <strong>Subtotal</strong>
            <strong>{subtotal === undefined ? "Pending" : money.format(subtotal)}</strong>
          </div>
          <div className="fleek-cart-checkout">
            {checkoutAvailable ? (
              <button className="fleek-bundle-action" type="button" onClick={() => void onCheckout()} disabled={busy}>
                {checkingOut ? "Checking cart…" : checkoutReady ? "Open preview checkout" : "Checkout"} <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <p className="fleek-bundles-facts">Checkout preview unavailable.</p>
            )}
          </div>
        </>
      ) : (
        <p>Your cart is empty.</p>
      )}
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
  const [{ cart, offers }, setCart] = useViewState<CartViewState>({ cart: [] });
  const [selected, setSelected] = useState<Selection>();
  const [cartOpen, setCartOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const [checkoutUrl, setCheckoutUrl] = useState<string>();
  const returnFocus = useRef<HTMLElement | null>(null);
  const browseFocus = useRef<HTMLButtonElement>(null);
  const storefrontOrigin = typeof responseMetadata?.storefrontOrigin === "string"
    ? responseMetadata.storefrontOrigin
    : undefined;
  const money = new Intl.NumberFormat(locale || "en-GB", { style: "currency", currency: "GBP" });
  const bundleCount = cart.reduce((total, line) => total + line.bundles, 0);
  const cartLines = cart.map((line) => {
    const key = offerKey(line);
    const searchOffer = output?.bundles.find((bundle) => offerKey(bundle) === key);
    return { line, offer: offers?.[key] ?? (searchOffer ? cartOffer(searchOffer) : undefined) };
  });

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

  async function addOffer(item: CartLine, offer?: CartOffer) {
    setFeedback(undefined);
    const result = await addToCart({ ...item, cart }).catch(() => undefined);
    if (result?.structuredContent && !result.isError) {
      const { cart: updatedCart } = result.structuredContent;
      setCart((current) => ({
        cart: updatedCart,
        offers: offer ? { ...current.offers, [offerKey(item)]: offer } : current.offers,
      }));
      setCheckoutUrl(undefined);
      setFeedback({ message: "Preview cart updated." });
    } else {
      const fallback = "We couldn’t update your preview cart. Try again.";
      setFeedback({ message: result ? toolError(result, fallback) : fallback, error: true });
    }
  }

  function removeOffer(item: CartLine) {
    const key = offerKey(item);
    setCart((current) => {
      const updatedOffers = { ...current.offers };
      delete updatedOffers[key];
      return { cart: current.cart.filter((line) => offerKey(line) !== key), offers: updatedOffers };
    });
    setCheckoutUrl(undefined);
    setFeedback({ message: "Offer removed from cart." });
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
        <div hidden={Boolean(selected) || cartOpen}>
          <BundleCarousel bundles={output.bundles} money={money} onSelect={(card) => void viewOffer(card)} />
        </div>
      ) : (
        <p className="fleek-bundles-facts" hidden={cartOpen}>No matching bundles.</p>
      )}
      {selected && (
        <div hidden={cartOpen}>
          <CartBundle
            key={offerKey(selected.card)}
            selection={selected}
            money={money}
            storefrontOrigin={storefrontOrigin}
            previousCount={cart.find((line) => offerKey(line) === offerKey(selected.card))?.bundles}
            adding={adding || checkingOut}
            onAdd={addOffer}
            onBack={closeOffer}
          />
        </div>
      )}
      {cartOpen && (
        <CartPanel
          lines={cartLines}
          money={money}
          busy={adding || checkingOut}
          checkingOut={checkingOut}
          checkoutReady={Boolean(checkoutUrl)}
          checkoutAvailable={Boolean(storefrontOrigin)}
          onBack={() => {
            setCartOpen(false);
            setFeedback(undefined);
            requestAnimationFrame(() => (browseFocus.current ?? returnFocus.current)?.focus());
          }}
          onUpdate={addOffer}
          onRemove={removeOffer}
          onCheckout={openCheckout}
        />
      )}
      {feedback && <p className="fleek-bundle-feedback" role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
      {!cartOpen && bundleCount > 0 && (
        <div className="fleek-bundle-cart" aria-label="Preview cart">
          <span>{bundleCount} {bundleCount === 1 ? "bundle" : "bundles"} in cart</span>
          <button ref={browseFocus} className="fleek-bundle-action" type="button" onClick={() => {
            setCartOpen(true);
            setFeedback(undefined);
          }}>
            View cart <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
