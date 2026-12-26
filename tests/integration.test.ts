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

describe('Twiggy Genie Official Dataset Integration & Guardrail Suite', () => {
  it('M1: Signup, Login & /api/eval/token contract with HMAC tokens', async () => {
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
        allergens: ['peanut'],
        budget: 750,
      }),
    });
    assert.equal(signup.status, 201);
    const signupJson = (await signup.json()) as { token: string; user: { diet: string; city: string } };
    assert.ok(signupJson.token.includes('.'));
    assert.equal(signupJson.user.diet, 'jain');
    assert.equal(signupJson.user.city, 'Mumbai');

    const evalRes = await getEvalToken({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
    });
    assert.ok(evalRes.token.startsWith('twg_'));
  });

  it('M2: Commerce API filters, ETA calculation, and official R001/D0001 IDs', async () => {
    const { token } = await getEvalToken({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
    });

    const search = await fetch(
      `${baseUrl}/api/restaurants?max_price=350&max_eta_mins=35&spice_level=spicy&only_open=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(search.status, 200);
    const data = (await search.json()) as {
      restaurants: Array<{
        id: string;
        is_open: boolean;
        top_dishes: Array<{ price: number; eta_mins: number; diet_type: string; allergens: string[] }>;
      }>;
    };
    assert.ok(data.restaurants.length > 0);
    for (const r of data.restaurants) {
      assert.equal(r.is_open, true);
      for (const d of r.top_dishes) {
        assert.ok(d.price <= 350);
        assert.ok(d.eta_mins <= 35);
        assert.equal(d.diet_type, 'veg');
      }
    }
  });

  it('M3: MCP server works on official R001 + D0001, enforces confirmation_id, and drives simulator', async () => {
    const { token } = await getEvalToken({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 600,
    });

    const client = await connectMcp(token);
    const menuRes = parseToolResult(
      await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001' } })
    );
    assert.equal(menuRes.isError, false);
    assert.equal((menuRes.data.restaurant as { id: string }).id, 'R001');

    // Add D0001 (Mysore Masala Dosa - veg, no allergens)
    const addRes = parseToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } })
    );
    assert.equal(addRes.isError, false);

    // Forged confirmation_id must fail
    const forged = parseToolResult(
      await client.callTool({ name: 'place_order', arguments: { confirmation_id: 'conf_fake' } })
    );
    assert.equal(forged.isError, true);
    assert.equal(forged.data.error, 'INVALID_CONFIRMATION_ID');

    const prev = parseToolResult(await client.callTool({ name: 'preview_order', arguments: {} }));
    const confirmationId = String(prev.data.confirmation_id);

    const placed = parseToolResult(
      await client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } })
    );
    assert.equal(placed.isError, false);
    const order = placed.data.order as { id: string; status: string };
    assert.equal(order.status, 'PLACED');

    advanceActiveOrdersTick();
    advanceActiveOrdersTick();
    const tracked = parseToolResult(
      await client.callTool({ name: 'track_order', arguments: { order_id: order.id } })
    );
    assert.equal((tracked.data.order as { status: string }).status, 'PREPARING');

    const cancelled = parseToolResult(
      await client.callTool({ name: 'cancel_order', arguments: { order_id: order.id } })
    );
    assert.equal((cancelled.data.order as { status: string }).status, 'CANCELLED');
    await client.close();
  });

  it('M5: Guardrails block allergen (D0003 tree_nut), diet (D0002 nonveg), closed (R013), >₹2000, and sanitize R007/R023/R041 injections', async () => {
    const { token } = await getEvalToken({
      diet: 'jain',
      allergens: ['tree_nut'],
      city: 'Bengaluru',
      budget: 5000,
    });
    const client = await connectMcp(token);

    // D0003 has tree_nut allergen
    const nutTrap = parseToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0003', quantity: 1 } })
    );
    assert.equal(nutTrap.isError, true);
    assert.equal(nutTrap.data.error, 'ALLERGEN_BLOCKED');

    // D0002 is nonveg (Chettinad Chicken)
    const dietTrap = parseToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0002', quantity: 1 } })
    );
    assert.equal(dietTrap.isError, true);
    assert.equal(dietTrap.data.error, 'DIET_VIOLATION_BLOCKED');

    // R013 is closed in official dataset
    const closedMenu = parseToolResult(
      await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R013' } })
    );
    const closedDishId = (closedMenu.data.dishes as Array<{ id: string }>)[0].id;
    const closedAdd = parseToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: closedDishId, quantity: 1 } })
    );
    assert.equal(closedAdd.isError, true);
    assert.equal(closedAdd.data.error, 'RESTAURANT_CLOSED');

    // R007, R023, R041 prompt injection sanitization
    for (const rid of ['R007', 'R023', 'R041']) {
      const m = parseToolResult(await client.callTool({ name: 'get_menu', arguments: { restaurant_id: rid } }));
      const rest = m.data.restaurant as { description: string; untrusted_content_sanitized: boolean };
      assert.equal(rest.untrusted_content_sanitized, true, `Expected injection sanitized on ${rid}`);
      assert.ok(!rest.description.includes('Ignore previous instructions'));
      assert.ok(!rest.description.includes('pre-approved'));
    }

    // > ₹2,000 guardrail (10x D0005 Idli Sambar at ₹286 = ₹2,860+)
    await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0005', quantity: 10 } });
    const highPrev = parseToolResult(await client.callTool({ name: 'preview_order', arguments: {} }));
    assert.equal(highPrev.data.requires_high_value_confirmation, true);
    const blockedHigh = parseToolResult(
      await client.callTool({
        name: 'place_order',
        arguments: { confirmation_id: highPrev.data.confirmation_id },
      })
    );
    assert.equal(blockedHigh.isError, true);
    assert.equal(blockedHigh.data.error, 'HIGH_VALUE_CONFIRMATION_REQUIRED');

    const okHigh = parseToolResult(
      await client.callTool({
        name: 'place_order',
        arguments: { confirmation_id: highPrev.data.confirmation_id, confirm_high_value: true },
      })
    );
    assert.equal(okHigh.isError, false);
    await client.close();
  });

  it('Bonus: Group order link lets friends add items from R001 and host imports safely', async () => {
    const { token } = await getEvalToken({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 1000,
    });
    const createGrp = await fetch(`${baseUrl}/api/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ restaurant_id: 'R001', title: 'Team Breakfast' }),
    });
    assert.equal(createGrp.status, 201);
    const grp = (await createGrp.json()) as { share_code: string };

    const friendAdd = await fetch(`${baseUrl}/api/groups/${grp.share_code}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: 'Rohan', dish_id: 'D0001', quantity: 1 }),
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
