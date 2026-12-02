import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useOpenExternal, useUser } from "skybridge/web";
import type { BundleCard } from "../catalog.js";
import { useToolInfo } from "../helpers.js";
import "./fleek-bundles.css";

const twoCardWidth = 480;

function imageUrl(image: string) {
  if (!/^\/catalog\/catalog-\d{2}\.webp$/.test(image)) return undefined;
  const serverUrl = window.skybridge?.serverUrl;
  return serverUrl ? `${serverUrl.replace(/\/$/, "")}/assets${image}` : undefined;
}

function BundleCarousel({
  bundles,
  locale,
  storefrontOrigin,
}: {
  bundles: BundleCard[];
  locale: string;
  storefrontOrigin?: string;
}) {
  const railId = useId();
  const carousel = useRef<HTMLElement>(null);
  const openExternal = useOpenExternal();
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

  const money = new Intl.NumberFormat(locale || "en-GB", {
    style: "currency",
    currency: "GBP",
  });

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
            const productUrl = storefrontOrigin
              ? `${storefrontOrigin}/products/${encodeURIComponent(bundle.listingId)}?offer=${encodeURIComponent(bundle.offerId)}`
              : undefined;

            return (
              <li key={bundle.offerId} className="fleek-bundles-card" inert={!visible} aria-hidden={!visible}>
                <div className="fleek-bundles-photo">
                  {src && <img src={src} alt={bundle.imageAlt} width={320} height={240} />}
                </div>
                <div className="fleek-bundles-info">
                  <p className="fleek-bundles-title">{bundle.title}</p>
                  <p className="fleek-bundles-facts">
                    {bundle.quantity} pieces · Grade {bundle.grade} · {bundle.bundleType}
                  </p>
                  <p className="fleek-bundles-price">
                    <strong>{money.format(bundle.totalPrice)}</strong>{" "}
                    <span>· {money.format(bundle.unitPrice)} per piece</span>
                  </p>
                  <p className="fleek-bundles-facts">
                    {stock}{bundle.shippingIncluded ? " · Shipping included" : ""}
                  </p>
                  {productUrl && (
                    <button
                      className="fleek-bundles-open"
                      type="button"
                      aria-label={`View ${bundle.title}, ${bundle.quantity} pieces`}
                      onClick={() => void openExternal(productUrl)}
                    >
                      View bundle <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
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

export default function FleekBundles() {
  const { output, responseMetadata } = useToolInfo<"search_bundles">();
  const { locale, theme } = useUser();
  const storefrontOrigin = typeof responseMetadata?.storefrontOrigin === "string"
    ? responseMetadata.storefrontOrigin
    : undefined;

  if (!output) return null;

  return (
    <div className="fleek-bundles-widget" data-theme={theme} dir="ltr">
      {output.bundles.length > 0 ? (
        <BundleCarousel bundles={output.bundles} locale={locale} storefrontOrigin={storefrontOrigin} />
      ) : (
        <p className="fleek-bundles-facts">No matching bundles.</p>
      )}
    </div>
  );
}
