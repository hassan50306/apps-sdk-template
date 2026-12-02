import { ExternalLink } from "lucide-react";
import { useOpenExternal, useUser } from "skybridge/web";
import { useToolInfo } from "../helpers.js";
import "./fleek-bundles.css";

export default function FleekCheckout() {
  const { output } = useToolInfo<"checkout">();
  const { theme } = useUser();
  const openExternal = useOpenExternal();
  if (!output) return null;

  return (
    <div className="fleek-bundles-widget" data-theme={theme} dir="ltr">
      <p>Preview checkout for {output.bundleCount} {output.bundleCount === 1 ? "bundle" : "bundles"}.</p>
      <div className="fleek-bundle-actions">
        <button className="fleek-bundle-action" type="button" onClick={() => openExternal(output.checkoutUrl, { redirectUrl: false })}>
          Open preview checkout <ExternalLink size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
