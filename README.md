# Apps SDK Template

A minimal TypeScript template for building ChatGPT and MCP Apps with widget rendering.

**This template has been generated and is powered by [Skybridge](https://github.com/alpic-ai/skybridge).**

## Getting Started

### Prerequisites

- Node.js 24+
- HTTP tunnel such as [ngrok](https://ngrok.com/download)

### Local Development

#### 1. Install

```bash
git clone git@github.com:alpic-ai/apps-sdk-template.git
cd apps-sdk-template
npm install
```

#### 2. Start your local server

Run the development server from the root directory:

```bash
npm run dev
```

Open DevTools to test your app locally: http://localhost:3000/
MCP server running at:  http://localhost:3000/mcp

#### 3. Connect to ChatGPT

- ChatGPT requires connectors to be publicly accessible. To expose your server on the Internet, run:
```bash
ngrok http 3000
```
- In ChatGPT, navigate to **Settings → Connectors → Create** and add the forwarding URL provided by ngrok suffixed with `/mcp` (e.g. `https://3785c5ddc4b6.ngrok-free.app/mcp`)

### Create your first widget

#### 1. Add a new widget

- Register a widget in `server/server.ts` with a unique name (e.g., `my-widget`)
- Create a matching React component at `web/src/widgets/my-widget.tsx`. The file name must match the widget name exactly

#### 2. Edit widgets with Hot Module Replacement (HMR)

Edit and save components in `web/src/widgets/` — changes appear instantly in the host

#### 3. Edit server code

Modify files in `server/` and reload your ChatGPT connector in **Settings → Connectors → [Your connector] → Reload**

## Deploy to Production

Use [Alpic](https://alpic.ai/) to deploy your OpenAI App to production

[![Deploy on Alpic](https://assets.alpic.ai/button.svg)](https://app.alpic.ai/new/clone?repositoryUrl=https%3A%2F%2Fgithub.com%2Falpic-ai%2Fapps-sdk-template)

- In ChatGPT, navigate to **Settings → Connectors → Create** and add your MCP server URL (e.g., `https://your-app-name.alpic.live`)

## Fleek catalog tools

`search_bundles` returns structured wholesale offers, and `get_bundle_details` checks the current data for an exact listing and offer. The Fleek marketplace renders results using its own product cards.

The `search_bundles` MCP view displays an inline carousel in MCP Apps hosts. The server delivers the demo photographs from `public/catalog`. Select a card to check the offer and add it to the chat's preview cart. View cart shows the offers, quantities and subtotal inside the chat, with controls to update quantities or remove offers. The `add_to_cart` tool sets a bundle count on the exact offer and returns a complete updated cart snapshot. The `checkout` tool rechecks stock and prepares a preview link the buyer can choose to open. Preview checkout does not take payments, place orders, or reserve stock.

Set `FLEEK_STOREFRONT_URL` to the storefront's HTTPS origin to open exact offers and the mock checkout route. The checkout handoff contains only offer identifiers and bundle counts. Use `http://127.0.0.1:3011` for a local storefront preview on port `3011`.

Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `FLEEK_EMBED_TOKEN`, and `FLEEK_MCP_TOKEN` in the Alpic service environment. Use the catalog project's publishable key and the token configured for its `fleek-embed` function. Configure the same `FLEEK_MCP_TOKEN` in the Fleek backend and set its `FLEEK_MCP_URL` to the Alpic service's HTTPS `/mcp` endpoint. The Fleek backend sends `Authorization: Bearer <FLEEK_MCP_TOKEN>` for Fleek tool calls.

## Resources

- [Skybridge Documentation](https://docs.skybridge.tech)
- [Apps SDK Documentation](https://developers.openai.com/apps-sdk)
- [Model Context Protocol Documentation](https://modelcontextprotocol.io/)
- [Alpic Documentation](https://docs.alpic.ai/)
