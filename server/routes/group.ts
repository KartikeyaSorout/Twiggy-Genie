import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { addToCart, spiceLevelToLabel } from '../commerce.js';
import { getDb, rowToUser } from '../db.js';
import { sanitizeUntrustedText } from '../guardrails.js';

export const groupRouter = Router();
const groupEvents = new EventEmitter();

function loadGroupOrder(shareCode: string) {
  const db = getDb();
  const group = db
    .prepare('SELECT * FROM group_orders WHERE share_code = ?')
    .get(shareCode) as Record<string, unknown> | undefined;
  if (!group) return null;

  const hostRow = db.prepare('SELECT * FROM users WHERE id = ?').get(String(group.host_user_id)) as
    | Record<string, unknown>
    | undefined;
  const host = hostRow ? rowToUser(hostRow) : null;

  let restaurant: Record<string, unknown> | null = null;
  if (group.restaurant_id) {
    const r = db
      .prepare('SELECT * FROM restaurants WHERE id = ?')
      .get(String(group.restaurant_id)) as Record<string, unknown> | undefined;
    if (r) {
      restaurant = {
        id: String(r.id),
        name: String(r.name),
        city: String(r.city),
        area: String(r.area),
        is_open: Boolean(r.is_open),
        delivery_fee: Number(r.delivery_fee),
      };
    }
  }

  const items = db
    .prepare(
      `SELECT goi.id, goi.guest_name, goi.dish_id, goi.quantity, goi.notes, goi.added_at,
              d.name as dish_name, d.price, d.diet_type, d.is_jain, d.spice_level, d.allergens_json
       FROM group_order_items goi
       JOIN dishes d ON d.id = goi.dish_id
       WHERE goi.group_order_id = ?
       ORDER BY goi.added_at ASC`
    )
    .all(String(group.id)) as Record<string, unknown>[];

  const menu = group.restaurant_id
    ? (
        db
          .prepare('SELECT * FROM dishes WHERE restaurant_id = ? AND is_available = 1')
          .all(String(group.restaurant_id)) as Record<string, unknown>[]
      ).map((d) => ({
        id: String(d.id),
        name: String(d.name),
        description: sanitizeUntrustedText(String(d.description)).cleanText,
        price: Number(d.price),
        diet_type: String(d.diet_type),
        is_jain: Boolean(d.is_jain),
        spice_level: spiceLevelToLabel(Number(d.spice_level)),
        allergens: JSON.parse(String(d.allergens_json || '[]')),
      }))
    : [];

  return {
    id: String(group.id),
    share_code: String(group.share_code),
    title: String(group.title),
    status: String(group.status),
    host_name: host?.name || 'Host',
    restaurant,
    items: items.map((it) => ({
      id: String(it.id),
      guest_name: String(it.guest_name),
      dish_id: String(it.dish_id),
      dish_name: String(it.dish_name),
      quantity: Number(it.quantity),
      price: Number(it.price),
      line_total: Number(it.price) * Number(it.quantity),
      diet_type: String(it.diet_type),
      notes: it.notes ? String(it.notes) : '',
    })),
    menu,
  };
}

groupRouter.post('/', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  let restaurantId = req.body?.restaurant_id ? String(req.body.restaurant_id) : null;
  if (!restaurantId) {
    const firstOpen = db
      .prepare('SELECT id FROM restaurants WHERE LOWER(city) = LOWER(?) AND is_open = 1 LIMIT 1')
      .get(req.user!.city) as { id: string } | undefined;
    restaurantId = firstOpen?.id || 'rest_001';
  }

  const shareCode = crypto.randomBytes(4).toString('hex').toUpperCase();
  const id = `grp_${crypto.randomUUID()}`;
  const title = String(req.body?.title || `${req.user!.name}'s Group Order`);

  db.prepare(
    'INSERT INTO group_orders (id, share_code, host_user_id, restaurant_id, title, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, shareCode, req.user!.id, restaurantId, title, 'OPEN', new Date().toISOString());

  res.status(201).json(loadGroupOrder(shareCode));
});

groupRouter.get('/:code', (req, res) => {
  const data = loadGroupOrder(String(req.params.code).toUpperCase());
  if (!data) {
    res.status(404).json({ error: 'GROUP_NOT_FOUND', message: 'Group order link not found.' });
    return;
  }
  res.json(data);
});

groupRouter.get('/:code/stream', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const data = loadGroupOrder(code);
  if (!data) {
    res.status(404).json({ error: 'GROUP_NOT_FOUND' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  res.write(`event: group_update\ndata: ${JSON.stringify(data)}\n\n`);

  const onUpdate = (updatedCode: string) => {
    if (updatedCode === code) {
      const fresh = loadGroupOrder(code);
      if (fresh) {
        res.write(`event: group_update\ndata: ${JSON.stringify(fresh)}\n\n`);
      }
    }
  };
  groupEvents.on('update', onUpdate);
  req.on('close', () => groupEvents.off('update', onUpdate));
});

groupRouter.post('/:code/items', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const db = getDb();
  const group = db
    .prepare('SELECT * FROM group_orders WHERE share_code = ?')
    .get(code) as Record<string, unknown> | undefined;
  if (!group) {
    res.status(404).json({ error: 'GROUP_NOT_FOUND' });
    return;
  }

  const guestName = String(req.body?.guest_name || 'Friend').trim().slice(0, 40);
  const dishId = String(req.body?.dish_id || '');
  const quantity = Math.max(1, Math.min(10, Number(req.body?.quantity ?? 1)));
  const notes = req.body?.notes ? String(req.body.notes).slice(0, 120) : '';

  const dish = db
    .prepare('SELECT id, restaurant_id FROM dishes WHERE id = ?')
    .get(dishId) as { id: string; restaurant_id: string } | undefined;
  if (!dish) {
    res.status(400).json({ error: 'DISH_NOT_FOUND', message: 'Invalid dish_id' });
    return;
  }

  db.prepare(
    'INSERT INTO group_order_items (id, group_order_id, guest_name, dish_id, quantity, notes, added_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(`goi_${crypto.randomUUID()}`, String(group.id), guestName, dishId, quantity, notes, new Date().toISOString());

  groupEvents.emit('update', code);
  res.json(loadGroupOrder(code));
});

groupRouter.post('/:code/import-to-cart', requireAuth, (req: AuthedRequest, res) => {
  const code = String(req.params.code).toUpperCase();
  const group = loadGroupOrder(code);
  if (!group) {
    res.status(404).json({ error: 'GROUP_NOT_FOUND' });
    return;
  }

  const added: string[] = [];
  const blocked: Array<{ dish: string; reason: string }> = [];

  for (const item of group.items) {
    const result = addToCart(req.user!, {
      dish_id: item.dish_id,
      quantity: item.quantity,
      replace_cart: added.length === 0,
    });
    if (result.ok) {
      added.push(`${item.quantity}x ${item.dish_name} (${item.guest_name})`);
    } else {
      blocked.push({ dish: item.dish_name, reason: result.error.message });
    }
  }

  res.json({ added, blocked });
});
