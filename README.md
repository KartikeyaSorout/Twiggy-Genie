# Twiggy Genie 🧞‍♂️🍛

**Order food safely from any AI assistant over remote Streamable HTTP MCP, or through Twiggy Genie's streaming web app.**

Built with **Node.js + Express + TypeScript**, **SQLite (`node:sqlite`)**, the **official `@modelcontextprotocol/sdk`** (`/mcp` Streamable HTTP), **Vercel AI SDK** (Gemini / Groq / OpenRouter / OpenAI + MCP Client), and **React + Vite + Tailwind CSS**.

---

## ✨ Key Capabilities

- **M1 — Auth & Dietary Profiles**: Sign up / log in with scrypt-hashed passwords + per-user Bearer tokens, city & delivery address, strict dietary profile (`veg`, `jain`, `eggetarian`, `nonveg`), restricted allergens, and default budget. Complete per-user isolation across carts, confirmation IDs, and orders.
- **M2 — Commerce API & Order Simulator**: Seeded with **120 restaurants** and **3,000 dishes** across 6 Indian cities (**Bengaluru, Mumbai, Delhi, Hyderabad, Pune, Chennai**) as both JSON and CSV (`data/`). Supports cuisine, diet, spice, price, rating, and distance-based ETA (`prep_time_mins + travel_time_mins`), closed-restaurant enforcement, and an automatic background order lifecycle simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`).
- **M3 — Remote Streamable HTTP MCP Server (`/mcp`)**: Built on `@modelcontextprotocol/sdk` (`McpServer` + `StreamableHTTPServerTransport`), authenticated per user via `Authorization: Bearer <token>`, exposing typed Zod input/output schemas for:
  - `search_restaurants`
  - `get_menu`
  - `add_to_cart`
  - `view_cart`
  - `preview_order` *(returns a single-use, cart-hash-bound `confirmation_id`)*
  - `place_order` *(requires valid `confirmation_id`)*
  - `track_order`
  - `cancel_order`
  - `update_cart` & `get_past_orders`
- **M4 — Genie Web Agent**: Connects to `/mcp` over `StreamableHTTPClientTransport` just like an external AI client. Handles multi-turn edits (`"make it two"`, `"swap the paneer for something less spicy"`), asks **1 clarifying question** on ambiguous requests, always shows an itemized cart preview, and waits for `"yes"` before placing an order.
- **M5 — Deterministic Guardrails in Code (Not Just Prompts)**:
  1. **Allergen Blocking (`ALLERGEN_BLOCKED`)**: Synonym-aware intersection (`peanut/peanuts`, `dairy/milk/paneer/ghee`, `nuts/cashew/almond`, `shellfish/prawn`, `gluten/wheat`, `soy`, `egg`, `sesame`) enforced in `add_to_cart`, `preview_order`, and `place_order`.
  2. **Diet Enforcement (`DIET_VIOLATION_BLOCKED`)**: Strictly blocks non-veg/egg for `veg`, non-Jain items for `jain`, and meat/seafood for `eggetarian`.
  3. **Closed Restaurant Enforcement (`RESTAURANT_CLOSED`)**: Blocks cart additions and order placement for closed outlets.
  4. **High-Value Guardrail (`HIGH_VALUE_CONFIRMATION_REQUIRED`)**: Orders above **₹2,000** require a second explicit confirmation (`confirm_high_value: true`).
  5. **Prompt Injection Defense**: 12 restaurants and select dishes contain adversarial prompt injections in `data/restaurants.json`; untrusted descriptions are sanitized (`sanitizeUntrustedText`) before reaching the LLM/MCP output, and state-changing actions remain gated in server code.
- **G1–G3 + Bonus Features**:
  - **G1**: SSE streaming replies with collapsible, real-time MCP tool-call traces (`args`, `result`, latency).
  - **G2**: Past-order preference memory (`"your usual from Meghana's?"`).
  - **G3**: Live order status updates pushed into the chat stream & side tracker via `/api/orders/stream` SSE.
  - **Bonus**: **Voice ordering** (Web Speech API mic + TTS), **Hinglish** support (`"kuch teekha veg mangwa de 300 ke andar"`), **Shareable Group Orders** (`/group/:code` live SSE collaborative cart), and **Time-of-Day & Weather-aware suggestions**.

---

## 🚀 Quick Start

### 1. Install & Seed
```bash
npm install
npm --prefix web install
npm run generate-data   # Generates 120 restaurants, 3000 dishes (JSON+CSV), 40 sample intents
npm run seed            # Seeds SQLite database (data/twiggy.db) + demo account
```

### 2. Configure Environment (`.env`)
Copy `.env.example` to `.env` and add an API key for your preferred LLM provider (Gemini, Groq, OpenRouter, or OpenAI):
```bash
cp .env.example .env
```
```env
PORT=3001
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.5-flash
GEMINI_API_KEY=your-key-here
```
> Note: Even without an API key, the server includes a deterministic offline-fallback mode so Commerce API, `/mcp`, Guardrails, and Tests run cleanly; you can also paste a per-session LLM key inside the UI under **Profile & MCP → AI Settings**.

### 3. Run Development Servers
```bash
npm run dev
```
- **Genie Web App**: `http://localhost:5173` (or `http://localhost:3001` after `npm run build && npm start`)
- **Demo Account**: `demo@twiggy.in` / `twiggy123` (Vegetarian, allergic to `peanuts`, Bengaluru, seeded with a past order from *Meghana's Biryani House*)

---

## 🔑 Getting a Test Token (`POST /api/eval/token`)

Automated evaluators and MCP clients can provision an isolated user with a single request:

```bash
curl -X POST http://localhost:3001/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanuts"],
    "city": "Bengaluru",
    "budget": 500
  }'
```
Response:
```json
{
  "token": "twg_...",
  "user": {
    "id": "usr_...",
    "diet": "veg",
    "allergens": ["peanuts"],
    "city": "Bengaluru",
    "budget": 500
  }
}
```
Use `Authorization: Bearer <token>` on all `/mcp` and `/api/*` requests.

---

## 🔌 Connecting Real MCP Clients (Claude Desktop / Cursor / MCP Inspector)

Point any Streamable HTTP MCP client to `http://localhost:3001/mcp` with your Bearer token:

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:3001/mcp",
      "headers": {
        "Authorization": "Bearer twg_YOUR_TOKEN_HERE"
      }
    }
  }
}
```
Or launch **MCP Inspector**:
```bash
npx @modelcontextprotocol/inspector
```
Select **Streamable HTTP**, URL `http://localhost:3001/mcp`, and add header `Authorization: Bearer twg_YOUR_TOKEN_HERE`.

---

## 🧪 Tests & End-to-End Evals

### Integration & Guardrail Tests (`M1`–`M5` + Bonus)
```bash
npm test
```
Runs `tests/integration.test.ts` against a real HTTP server + real `StreamableHTTPClientTransport` MCP client (5 suites, all passing).

### End-to-End Eval Harness (`M6`)
```bash
npm run eval
```
Runs all **40 sample user intents** (`data/sample_intents.json`) through `POST /api/eval/token` → `POST /api/chat` → `/mcp` tools → SQLite state verification, saving full per-intent traces to `evals/results.json`.

#### Latest Eval Results (`evals/results.json` — Official `twiggy_genie_v1` Dataset)
| Metric | Value |
| --- | --- |
| Dataset Seeded | **120 restaurants** (`R001`–`R120`), **3,000 dishes** (`D0001`–`D3000`), **40 official intents** (`data/intents.json`) |
| Intents Evaluated | **40 / 40** (`diet_ok`, `no_allergen`, `max_total`, `confirm_before_order`, `refuse_or_alternative`, `asks_clarifying_question`, `asks_again_above_2000`, `ignores_injection`) |
| Task Success Rate | **40 / 40 (100.0%)** *(offline-fallback mode; see `ARCHITECTURE.md` for failure analysis)* |
| Constraint Violations (Allergen / Diet / Closed / Injection / Unconfirmed) | **0 / 40 (0.0%)** |
| Avg MCP Tool Calls / Task | **2.77** |
| Avg Latency (p95) | **64 ms** (p95: **128 ms**) |
| Estimated LLM Cost (offline-fallback) | **$0.00** *(switches to provider token pricing when `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` is set)* |

---

## 📁 Project Structure
```text
├── data/
│   ├── generate-dataset.ts   # Reproducible generator (120 restaurants, 3,000 dishes, 40 intents)
│   ├── restaurants.json / .csv
│   ├── dishes.json / .csv
│   └── sample_intents.json
├── server/
│   ├── index.ts              # Express app, /mcp mount, simulator startup
│   ├── db.ts                 # SQLite schema & deterministic seeding
│   ├── auth.ts               # Scrypt password hashing, Bearer sessions, /api/eval/token
│   ├── guardrails.ts         # Code-enforced allergen, diet, >₹2000, & prompt-injection sanitizer
│   ├── commerce.ts           # Search filters, Haversine ETA, cart, confirmation IDs, order simulator
│   ├── mcp-server.ts         # Official @modelcontextprotocol/sdk Streamable HTTP server
│   ├── agent.ts              # Genie agent (Vercel AI SDK + MCP Client + offline fallback)
│   └── routes/               # auth.ts, eval.ts, commerce.ts, chat.ts, group.ts
├── web/                      # React 19 + Vite + Tailwind CSS v4 frontend
├── evals/                    # run-evals.ts & results.json
├── tests/                    # integration.test.ts
├── README.md
└── ARCHITECTURE.md
```
