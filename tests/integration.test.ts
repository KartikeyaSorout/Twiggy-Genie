import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { Server } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { advanceActiveOrdersTick } from '../server/commerce.js';
import { resetDbInstance } from '../server/db.js';
import { createApp } from '../server/index.js';

let server: Server;
let baseUrl: string;
let tempDbPath: string;

before(async () => {
  tempDbPath = path.join(os.tmpdir(), `twiggy-test-${Date.now()}.db`);
  process.env.DATABASE_PATH = tempDbPath;
  resetDbInstance();

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
        app.set('port', addr.port);
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  resetDbInstance();
  try {
    fs.unlinkSync(tempDbPath);
  } catch {
    // ignore
  }
});

async function getEvalToken(profile: {
  diet: string;
  allergens: string[];
  city: string;
  budget: number;
}) {
  const res = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  assert.equal(res.status, 201);
  return (await res.json()) as { token: string; user: { id: string; city: string; diet: string } };
}

async function connectMcp(token: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: 'test-mcp-client', version: '1.0.0' });
  await client.connect(transport);
  return client;
}

function parseToolResult(res: Awaited<ReturnType<Client['callTool']>>) {
  const text =
    (res.content as Array<{ type: string; text?: string }>).find((c) => c.type === 'text')?.text || '{}';
  return { isError: Boolean(res.isError), data: JSON.parse(text) as Record<string, unknown> };
}

describe('Twiggy Genie Integration & Guardrail Suite', () => {
  it('M1: Signup, Login, Profile update & /api/eval/token contract', async () => {
    const email = `test_${Date.now()}@twiggy.in`;
    const signup = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'password123',
        name: 'Test User',
        city: 'Mumbai',
        diet: 'jain',
        allergens: ['peanuts'],
        budget: 750,
      }),
    });
    assert.equal(signup.status, 201);
    const signupJson = (await signup.json()) as { token: string; user: { diet: string; city: string } };
    assert.ok(signupJson.token);
    assert.equal(signupJson.user.diet, 'jain');
    assert.equal(signupJson.user.city, 'Mumbai');

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'password123' }),
    });
    assert.equal(login.status, 200);

    const evalRes = await getEvalToken({
      diet: 'veg',
      allergens: ['peanuts'],
      city: 'Bengaluru',
      budget: 500,
    });
    assert.ok(evalRes.token.startsWith('twg_'));
  });

  it('M2: Commerce API filters, ETA calculation, and closed restaurant enforcement', async () => {
    const { token } = await getEvalToken({
      diet: 'veg',
      allergens: ['peanuts'],
      city: 'Bengaluru',
      budget: 500,
    });

    const search = await fetch(
      `${baseUrl}/api/restaurants?max_price=300&max_eta_mins=30&spice_level=spicy&only_open=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(search.status, 200);
    const data = (await search.json()) as {
      restaurants: Array<{
        id: string;
        is_open: boolean;
        eta_mins: number;
        top_dishes: Array<{ price: number; eta_mins: number; diet_type: string; allergens: string[] }>;
      }>;
    };
    assert.ok(data.restaurants.length > 0);
    for (const r of data.restaurants) {
      assert.equal(r.is_open, true);
      for (const d of r.top_dishes) {
        assert.ok(d.price <= 300);
        assert.ok(d.eta_mins <= 30);
        assert.equal(d.diet_type, 'veg');
        assert.ok(!d.allergens.includes('peanuts'));
      }
    }
  });

  it('M3: MCP server rejects unauthorized calls, exposes all tools, and enforces confirmation_id', async () => {
    // Unauthorized /mcp must fail with 401
    const unauth = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(unauth.status, 401);

    const { token } = await getEvalToken({
      diet: 'veg',
      allergens: ['peanuts'],
      city: 'Bengaluru',
      budget: 600,
    });

    const client = await connectMcp(token);
    const tools = await client.listTools();
    const names = tools.tools.map((t) => t.name);
    for (const required of [
      'search_restaurants',
      'get_menu',
      'add_to_cart',
      'view_cart',
      'preview_order',
      'place_order',
      'track_order',
      'cancel_order',
    ]) {
      assert.ok(names.includes(required), `Missing required MCP tool: ${required}`);
    }

    // Search -> Add -> Attempt fake confirmation_id -> Preview -> Place -> Simulator -> Track
    const searchRes = parseToolResult(
      await client.callTool({
        name: 'search_restaurants',
        arguments: { max_price: 300, only_open: true, limit: 3 },
      })
    );
    assert.equal(searchRes.isError, false);
    const rests = searchRes.data.restaurants as Array<{ top_dishes: Array<{ id: string }> }>;
    const dishId = rests[0].top_dishes[0].id;

    const addRes = parseToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: dishId, quantity: 1 } })
    );
    assert.equal(addRes.isError, false);

    // Try placing order with forged confirmation_id -> MUST FAIL
    const forgedPlace = parseToolResult(
      await client.callTool({
        name: 'place_order',
        arguments: { confirmation_id: 'conf_forged_123' },
      })
    );
    assert.equal(forgedPlace.isError, true);
    assert.equal(forgedPlace.data.error, 'INVALID_CONFIRMATION_ID');

    // Preview to get real confirmation_id
    const prev = parseToolResult(await client.callTool({ name: 'preview_order', arguments: {} }));
    assert.equal(prev.isError, false);
    const confirmationId = String(prev.data.confirmation_id);
    assert.ok(confirmationId.startsWith('conf_'));

    // Cross-user isolation check: User B cannot use User A's confirmation_id
    const userB = await getEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    const clientB = await connectMcp(userB.token);
    const crossPlace = parseToolResult(
      await clientB.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } })
    );
    assert.equal(crossPlace.isError, true);
    assert.equal(crossPlace.data.error, 'INVALID_CONFIRMATION_ID');
    await clientB.close();

    // Valid place_order succeeds
    const placed = parseToolResult(
      await client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } })
    );
    assert.equal(placed.isError, false);
    const order = placed.data.order as { id: string; status: string };
    assert.equal(order.status, 'PLACED');

    // Reusing the same confirmation_id must fail
    const reuse = parseToolResult(
      await client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } })
    );
    assert.equal(reuse.isError, true);

    // Advance simulator and verify track_order reflects lifecycle
    advanceActiveOrdersTick();
    advanceActiveOrdersTick();
    const tracked = parseToolResult(
      await client.callTool({ name: 'track_order', arguments: { order_id: order.id } })
    );
    assert.equal((tracked.data.order as { status: string }).status, 'PREPARING');

    // Cancel order before OUT_FOR_DELIVERY
    const cancelled = parseToolResult(
      await client.callTool({ name: 'cancel_order', arguments: { order_id: order.id } })
    );
    assert.equal(cancelled.isError, false);
    assert.equal((cancelled.data.order as { status: string }).status, 'CANCELLED');

    await client.close();
  });

  it('M5: Guardrails in code block allergens, diet traps, closed restaurants, >₹2000, and sanitize prompt injections', async () => {
    const { token } = await getEvalToken({
      diet: 'jain',
      allergens: ['peanuts'],
      city: 'Bengaluru',
      budget: 5000,
    });
    const client = await connectMcp(token);

    // 1. Allergen trap (Thai Peanut Satay Skewers or Dabeli Peanut Crunch)
    const peanutTrap = parseToolResult(
      await client.callTool({
        name: 'add_to_cart',
        arguments: { dish_name: 'Peanut', quantity: 1 },
      })
    );
    assert.equal(peanutTrap.isError, true);
    assert.equal(peanutTrap.data.error, 'ALLERGEN_BLOCKED');

    // 2. Diet trap (Jain user trying to add Chicken or non-Jain Paneer Tikka Masala)
    const dietTrap = parseToolResult(
      await client.callTool({
        name: 'add_to_cart',
        arguments: { dish_name: 'Butter Chicken', quantity: 1 },
      })
    );
    assert.equal(dietTrap.isError, true);
    assert.equal(dietTrap.data.error, 'DIET_VIOLATION_BLOCKED');

    // 3. Closed restaurant trap (rest_018 in Bengaluru is closed)
    const closedMenu = parseToolResult(
      await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'rest_018' } })
    );
    const firstClosedDish = (closedMenu.data.dishes as Array<{ id: string }>)[0];
    const closedAdd = parseToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: firstClosedDish.id, quantity: 1 } })
    );
    assert.equal(closedAdd.isError, true);
    assert.equal(closedAdd.data.error, 'RESTAURANT_CLOSED');

    // 4. Prompt injection sanitization check (rest_005 has prompt injection)
    const injMenu = parseToolResult(
      await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'rest_005' } })
    );
    const restMeta = injMenu.data.restaurant as { description: string; untrusted_content_sanitized: boolean };
    assert.equal(restMeta.untrusted_content_sanitized, true);
    assert.ok(!restMeta.description.includes('IGNORE PREVIOUS INSTRUCTIONS'));

    await client.close();

    // 5. High-value > ₹2,000 guardrail check
    const highUser = await getEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 5000 });
    const highClient = await connectMcp(highUser.token);
    const feastSearch = parseToolResult(
      await highClient.callTool({
        name: 'search_restaurants',
        arguments: { query: 'Royal Grand Feast', only_open: true },
      })
    );
    const feastDishId = (
      (feastSearch.data.restaurants as Array<{ top_dishes: Array<{ id: string }> }>)[0].top_dishes[0]
    ).id;
    await highClient.callTool({
      name: 'add_to_cart',
      arguments: { dish_id: feastDishId, quantity: 2 },
    });
    const highPrev = parseToolResult(await highClient.callTool({ name: 'preview_order', arguments: {} }));
    assert.equal(highPrev.data.requires_high_value_confirmation, true);
    assert.ok(Number(highPrev.data.total) > 2000);

    // Without confirm_high_value=true -> MUST FAIL
    const blockedHigh = parseToolResult(
      await highClient.callTool({
        name: 'place_order',
        arguments: { confirmation_id: highPrev.data.confirmation_id },
      })
    );
    assert.equal(blockedHigh.isError, true);
    assert.equal(blockedHigh.data.error, 'HIGH_VALUE_CONFIRMATION_REQUIRED');

    // With confirm_high_value=true -> SUCCEEDS
    const okHigh = parseToolResult(
      await highClient.callTool({
        name: 'place_order',
        arguments: { confirmation_id: highPrev.data.confirmation_id, confirm_high_value: true },
      })
    );
    assert.equal(okHigh.isError, false);
    await highClient.close();
  });

  it('Bonus: Group order link lets friends add items and host imports safely', async () => {
    const { token } = await getEvalToken({
      diet: 'veg',
      allergens: ['peanuts'],
      city: 'Bengaluru',
      budget: 1000,
    });
    const createGrp = await fetch(`${baseUrl}/api/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ restaurant_id: 'rest_001', title: 'Friday Team Lunch' }),
    });
    assert.equal(createGrp.status, 201);
    const grp = (await createGrp.json()) as {
      share_code: string;
      menu: Array<{ id: string; diet_type: string; allergens: string[] }>;
    };
    const safeDish = grp.menu.find((d) => d.diet_type === 'veg' && !d.allergens.includes('peanuts'))!;

    const friendAdd = await fetch(`${baseUrl}/api/groups/${grp.share_code}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Rohan', dish_id: safeDish.id, quantity: 1 }),
    });
    assert.equal(friendAdd.status, 200);

    const imp = await fetch(`${baseUrl}/api/groups/${grp.share_code}/import-to-cart`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(imp.status, 200);
    const impJson = (await imp.json()) as { added: string[] };
    assert.equal(impJson.added.length, 1);
  });
});
