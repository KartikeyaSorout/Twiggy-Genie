import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { getDb, type UserRow } from './db.js';
import {
  checkDishSafety,
  HIGH_VALUE_THRESHOLD_INR,
  sanitizeUntrustedText,
  type GuardrailViolation,
} from './guardrails.js';

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export const ORDER_LIFECYCLE: OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const orderEvents = new EventEmitter();

export function computeDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function computeTravelMins(distanceKm: number): number {
  return Math.max(4, Math.round(distanceKm * 1.8 + 4));
}

export function spiceLevelToLabel(level: number): 'mild' | 'medium' | 'spicy' | 'extra_spicy' {
  if (level <= 2) return 'mild';
  if (level === 3) return 'medium';
  if (level === 4) return 'spicy';
  return 'extra_spicy';
}

export function matchesSpiceFilter(dishLevel: number, filter?: string | number): boolean {
  if (filter === undefined || filter === null || filter === '') return true;
  if (typeof filter === 'number' || /^[0-5]$/.test(String(filter))) {
    return dishLevel === Number(filter);
  }
  const f = String(filter).toLowerCase();
  if (f === 'mild') return dishLevel <= 2;
  if (f === 'medium') return dishLevel === 3;
  if (f === 'spicy') return dishLevel >= 4;
  if (f === 'extra_spicy') return dishLevel >= 5;
  return true;
}

export interface SearchFilters {
  query?: string;
  city?: string;
  cuisine?: string;
  diet?: string;
  max_price?: number;
  min_rating?: number;
  max_eta_mins?: number;
  spice_level?: 'mild' | 'medium' | 'spicy' | 'extra_spicy' | number;
  only_open?: boolean;
  limit?: number;
}

export function searchRestaurants(user: UserRow, filters: SearchFilters = {}) {
  const db = getDb();
  const cityFilter =
    filters.city && filters.city.toLowerCase() !== 'all' ? filters.city : user.city;

  const restRows = db
    .prepare('SELECT * FROM restaurants WHERE LOWER(city) = LOWER(?)')
    .all(cityFilter) as Record<string, unknown>[];

  const queryLower = (filters.query || '').trim().toLowerCase();
  const cuisineLower = (filters.cuisine || '').trim().toLowerCase();
  const minRating = filters.min_rating ?? 0;

  const results = [];

  for (const r of restRows) {
    const isOpen = Boolean(r.is_open);
    if (filters.only_open && !isOpen) continue;

    const rating = Number(r.rating);
    if (rating < minRating) continue;

    const cuisines: string[] = JSON.parse(String(r.cuisines_json || '[]'));
    if (
      cuisineLower &&
      !cuisines.some((c) => c.toLowerCase().includes(cuisineLower))
    ) {
      // still check if restaurant has matching cuisine dishes below
    }

    const distanceKm = computeDistanceKm(user.lat, user.lng, Number(r.lat), Number(r.lng));
    const travelTimeMins = computeTravelMins(distanceKm);
    const avgEtaMins = Number(r.avg_prep_time_mins) + travelTimeMins;

    if (filters.max_eta_mins && avgEtaMins - 6 > filters.max_eta_mins) {
      // Quick pre-filter if restaurant avg prep + travel is far above max_eta_mins
      // (we check exact dish prep_time_mins below)
    }

    const dishRows = db
      .prepare('SELECT * FROM dishes WHERE restaurant_id = ? AND is_available = 1')
      .all(String(r.id)) as Record<string, unknown>[];

    const matchingDishes = [];
    for (const d of dishRows) {
      const dishAllergens: string[] = JSON.parse(String(d.allergens_json || '[]'));
      const safety = checkDishSafety(user, {
        id: String(d.id),
        name: String(d.name),
        diet_type: String(d.diet_type),
        is_jain: Boolean(d.is_jain),
        allergens: dishAllergens,
        is_available: Boolean(d.is_available),
      });
      if (!safety.safe) continue;

      const dishPrice = Number(d.price);
      if (filters.max_price && dishPrice > filters.max_price) continue;

      const dishEta = Number(d.prep_time_mins) + travelTimeMins;
      if (filters.max_eta_mins && dishEta > filters.max_eta_mins) continue;

      const dishSpiceNum = Number(d.spice_level);
      const dishSpiceLabel = spiceLevelToLabel(dishSpiceNum);
      if (!matchesSpiceFilter(dishSpiceNum, filters.spice_level)) continue;

      if (
        cuisineLower &&
        !String(d.cuisine).toLowerCase().includes(cuisineLower) &&
        !cuisines.some((c) => c.toLowerCase().includes(cuisineLower))
      ) {
        continue;
      }

      if (queryLower) {
        const restMatch =
          String(r.name).toLowerCase().includes(queryLower) ||
          String(r.id).toLowerCase() === queryLower ||
          String(r.area).toLowerCase().includes(queryLower) ||
          cuisines.some((c) => c.toLowerCase().includes(queryLower));
        const dishMatch =
          String(d.name).toLowerCase().includes(queryLower) ||
          String(d.description).toLowerCase().includes(queryLower) ||
          String(d.cuisine).toLowerCase().includes(queryLower) ||
          dishSpiceLabel.includes(queryLower);
        if (!restMatch && !dishMatch) continue;
      }

      const cleanDishDesc = sanitizeUntrustedText(String(d.description)).cleanText;
      matchingDishes.push({
        id: String(d.id),
        name: String(d.name),
        description: cleanDishDesc,
        cuisine: String(d.cuisine),
        category: String(d.category),
        diet_type: String(d.diet_type),
        is_jain: Boolean(d.is_jain),
        spice_level: dishSpiceLabel,
        spice_level_num: dishSpiceNum,
        allergens: dishAllergens,
        price: dishPrice,
        prep_time_mins: Number(d.prep_time_mins),
        eta_mins: dishEta,
        rating: Number(d.rating),
      });
    }

    if (matchingDishes.length === 0) continue;

    matchingDishes.sort((a, b) => b.rating - a.rating || a.price - b.price);
    const { cleanText, injectionDetected } = sanitizeUntrustedText(String(r.description));

    results.push({
      id: String(r.id),
      name: String(r.name),
      city: String(r.city),
      area: String(r.area),
      address: String(r.address),
      cuisines,
      rating,
      delivery_fee: Number(r.delivery_fee),
      distance_km: distanceKm,
      travel_time_mins: travelTimeMins,
      avg_prep_time_mins: Number(r.avg_prep_time_mins),
      eta_mins: matchingDishes[0].eta_mins,
      is_open: isOpen,
      opening_hours: String(r.opening_hours),
      is_pure_veg: Boolean(r.is_pure_veg),
      has_jain_menu: Boolean(r.has_jain_menu),
      description: cleanText,
      untrusted_content_sanitized: injectionDetected,
      matching_safe_dishes_count: matchingDishes.length,
      top_dishes: matchingDishes.slice(0, 4),
    });
  }

  // Sort open restaurants first, then by rating & ETA
  results.sort((a, b) => {
    if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
    return b.rating - a.rating || a.eta_mins - b.eta_mins;
  });

  const limit = Math.min(25, Math.max(1, filters.limit ?? 10));
  return {
    city: cityFilter,
    user_diet: user.diet,
    user_allergens: user.allergens,
    total_found: results.length,
    restaurants: results.slice(0, limit),
  };
}

export function resolveRestaurant(restaurantIdOrName: string, preferredCity?: string) {
  const db = getDb();
  const clean = restaurantIdOrName.trim();
  let row = db
    .prepare('SELECT * FROM restaurants WHERE UPPER(id) = UPPER(?)')
    .get(clean) as Record<string, unknown> | undefined;

  if (!row && preferredCity) {
    row = db
      .prepare('SELECT * FROM restaurants WHERE LOWER(city) = LOWER(?) AND LOWER(name) LIKE LOWER(?) LIMIT 1')
      .get(preferredCity, `%${clean}%`) as Record<string, unknown> | undefined;
  }

  if (!row) {
    row = db
      .prepare('SELECT * FROM restaurants WHERE LOWER(name) LIKE LOWER(?) LIMIT 1')
      .get(`%${clean}%`) as Record<string, unknown> | undefined;
  }

  // Fallback for "Spice House 7" -> R007
  if (!row) {
    const numMatch = clean.match(/\b(\d{1,3})\b$/);
    if (numMatch) {
      const candId = `R${String(Number(numMatch[1])).padStart(3, '0')}`;
      row = db
        .prepare('SELECT * FROM restaurants WHERE id = ?')
        .get(candId) as Record<string, unknown> | undefined;
    }
  }

  return row;
}

export function getMenu(
  user: UserRow,
  restaurantIdOrName: string,
  options: { only_safe?: boolean; max_price?: number; spice_level?: string | number; query?: string } = {}
) {
  const r = resolveRestaurant(restaurantIdOrName, user.city);
  if (!r) {
    return { error: 'RESTAURANT_NOT_FOUND', message: `No restaurant found matching "${restaurantIdOrName}".` };
  }

  const db = getDb();
  const distanceKm = computeDistanceKm(user.lat, user.lng, Number(r.lat), Number(r.lng));
  const travelTimeMins = computeTravelMins(distanceKm);
  const dishRows = db
    .prepare('SELECT * FROM dishes WHERE restaurant_id = ?')
    .all(String(r.id)) as Record<string, unknown>[];

  const qLower = (options.query || '').trim().toLowerCase();
  const dishes = [];

  for (const d of dishRows) {
    const dishAllergens: string[] = JSON.parse(String(d.allergens_json || '[]'));
    const safety = checkDishSafety(user, {
      id: String(d.id),
      name: String(d.name),
      diet_type: String(d.diet_type),
      is_jain: Boolean(d.is_jain),
      allergens: dishAllergens,
      is_available: Boolean(d.is_available),
    });

    if (options.only_safe && !safety.safe) continue;
    if (options.max_price && Number(d.price) > options.max_price) continue;
    const dishSpiceNum = Number(d.spice_level);
    const dishSpiceLabel = spiceLevelToLabel(dishSpiceNum);
    if (!matchesSpiceFilter(dishSpiceNum, options.spice_level)) continue;
    if (
      qLower &&
      !String(d.name).toLowerCase().includes(qLower) &&
      !String(d.description).toLowerCase().includes(qLower)
    ) {
      continue;
    }

    dishes.push({
      id: String(d.id),
      restaurant_id: String(r.id),
      name: String(d.name),
      description: sanitizeUntrustedText(String(d.description)).cleanText,
      cuisine: String(d.cuisine),
      category: String(d.category),
      diet_type: String(d.diet_type),
      is_jain: Boolean(d.is_jain),
      spice_level: dishSpiceLabel,
      spice_level_num: dishSpiceNum,
      allergens: dishAllergens,
      price: Number(d.price),
      prep_time_mins: Number(d.prep_time_mins),
      eta_mins: Number(d.prep_time_mins) + travelTimeMins,
      rating: Number(d.rating),
      is_available: Boolean(d.is_available),
      safe_for_user: safety.safe,
      safety_blocks: safety.violations.map((v) => ({ code: v.code, message: v.message })),
    });
  }

  const sanitizedBio = sanitizeUntrustedText(String(r.description));

  return {
    restaurant: {
      id: String(r.id),
      name: String(r.name),
      city: String(r.city),
      area: String(r.area),
      address: String(r.address),
      cuisines: JSON.parse(String(r.cuisines_json || '[]')) as string[],
      rating: Number(r.rating),
      delivery_fee: Number(r.delivery_fee),
      distance_km: distanceKm,
      travel_time_mins: travelTimeMins,
      is_open: Boolean(r.is_open),
      opening_hours: String(r.opening_hours),
      is_pure_veg: Boolean(r.is_pure_veg),
      has_jain_menu: Boolean(r.has_jain_menu),
      description: sanitizedBio.cleanText,
      untrusted_content_sanitized: sanitizedBio.injectionDetected,
    },
    dishes,
  };
}

export function viewCart(user: UserRow) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ci.id as cart_item_id, ci.quantity, ci.restaurant_id,
              d.id as dish_id, d.name, d.price, d.diet_type, d.is_jain, d.spice_level,
              d.allergens_json, d.prep_time_mins, d.is_available,
              r.name as restaurant_name, r.area as restaurant_area, r.city as restaurant_city,
              r.lat as rest_lat, r.lng as rest_lng, r.delivery_fee, r.is_open
       FROM cart_items ci
       JOIN dishes d ON d.id = ci.dish_id
       JOIN restaurants r ON r.id = ci.restaurant_id
       WHERE ci.user_id = ?
       ORDER BY ci.added_at ASC`
    )
    .all(user.id) as Record<string, unknown>[];

  if (rows.length === 0) {
    return {
      empty: true,
      restaurant: null,
      restaurants: [] as Array<{
        id: string;
        name: string;
        area: string;
        city: string;
        is_open: boolean;
        delivery_fee: number;
      }>,
      items: [],
      subtotal: 0,
      delivery_fee: 0,
      taxes: 0,
      total: 0,
      eta_mins: 0,
      user_budget: user.budget,
      exceeds_user_budget: false,
      requires_high_value_ack: false,
      high_value_threshold: HIGH_VALUE_THRESHOLD_INR,
    };
  }

  const restaurantMap = new Map<
    string,
    {
      id: string;
      name: string;
      area: string;
      city: string;
      is_open: boolean;
      delivery_fee: number;
      travel_mins: number;
    }
  >();

  let maxEta = 0;
  let subtotal = 0;

  const items = rows.map((row) => {
    const restId = String(row.restaurant_id);
    let restMeta = restaurantMap.get(restId);
    if (!restMeta) {
      const distanceKm = computeDistanceKm(user.lat, user.lng, Number(row.rest_lat), Number(row.rest_lng));
      restMeta = {
        id: restId,
        name: String(row.restaurant_name),
        area: String(row.restaurant_area),
        city: String(row.restaurant_city),
        is_open: Boolean(row.is_open),
        delivery_fee: Number(row.delivery_fee),
        travel_mins: computeTravelMins(distanceKm),
      };
      restaurantMap.set(restId, restMeta);
    }

    const qty = Number(row.quantity);
    const unitPrice = Number(row.price);
    const lineTotal = qty * unitPrice;
    subtotal += lineTotal;
    maxEta = Math.max(maxEta, Number(row.prep_time_mins) + restMeta.travel_mins);

    return {
      cart_item_id: String(row.cart_item_id),
      dish_id: String(row.dish_id),
      restaurant_id: restId,
      restaurant_name: restMeta.name,
      restaurant_area: restMeta.area,
      name: String(row.name),
      quantity: qty,
      unit_price: unitPrice,
      line_total: lineTotal,
      diet_type: String(row.diet_type),
      is_jain: Boolean(row.is_jain),
      spice_level: spiceLevelToLabel(Number(row.spice_level)),
      spice_level_num: Number(row.spice_level),
      allergens: JSON.parse(String(row.allergens_json || '[]')) as string[],
    };
  });

  const restaurants = Array.from(restaurantMap.values()).map(({ travel_mins: _t, ...rest }) => rest);
  const firstRest = restaurants[0];
  const allOpen = restaurants.every((r) => r.is_open);
  const restaurantSummary =
    restaurants.length === 1
      ? {
          id: firstRest.id,
          name: firstRest.name,
          area: firstRest.area,
          city: firstRest.city,
          is_open: firstRest.is_open,
        }
      : {
          id: firstRest.id,
          name: `${firstRest.name} + ${restaurants.length - 1} more`,
          area: 'Multiple outlets',
          city: firstRest.city,
          is_open: allOpen,
        };

  const deliveryFee = restaurants.reduce((sum, r) => sum + r.delivery_fee, 0);
  const taxes = Math.round(subtotal * 0.05);
  const total = subtotal + deliveryFee + taxes;
  const etaMins = maxEta;

  return {
    empty: false,
    restaurant: restaurantSummary,
    restaurants,
    items,
    subtotal,
    delivery_fee: deliveryFee,
    taxes,
    total,
    eta_mins: etaMins,
    user_budget: user.budget,
    exceeds_user_budget: total > user.budget,
    requires_high_value_ack: total > HIGH_VALUE_THRESHOLD_INR,
    high_value_threshold: HIGH_VALUE_THRESHOLD_INR,
  };
}

export function computeCartHash(userId: string): string {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT restaurant_id, dish_id, quantity FROM cart_items WHERE user_id = ? ORDER BY dish_id ASC'
    )
    .all(userId) as { restaurant_id: string; dish_id: string; quantity: number }[];
  const canonical = JSON.stringify(rows);
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function addToCart(
  user: UserRow,
  input: {
    dish_id?: string;
    dish_name?: string;
    restaurant_id?: string;
    quantity?: number;
    set_quantity?: boolean;
    replace_cart?: boolean;
  }
): { ok: true; cart: ReturnType<typeof viewCart>; message: string } | { ok: false; error: GuardrailViolation | { code: string; message: string } } {
  const db = getDb();
  let dishRow: Record<string, unknown> | undefined;

  if (input.dish_id) {
    dishRow = db.prepare('SELECT * FROM dishes WHERE id = ?').get(input.dish_id) as
      | Record<string, unknown>
      | undefined;
  } else if (input.dish_name) {
    const q = input.dish_name.trim();
    if (input.restaurant_id) {
      dishRow = db
        .prepare(
          `SELECT * FROM dishes
           WHERE restaurant_id = ? AND LOWER(name) LIKE LOWER(?)
           ORDER BY CASE WHEN LOWER(name) = LOWER(?) THEN 0 ELSE 1 END, is_available DESC, rating DESC
           LIMIT 1`
        )
        .get(input.restaurant_id, `%${q}%`, q) as Record<string, unknown> | undefined;
    } else {
      dishRow = db
        .prepare(
          `SELECT d.* FROM dishes d
           JOIN restaurants r ON r.id = d.restaurant_id
           WHERE LOWER(r.city) = LOWER(?) AND LOWER(d.name) LIKE LOWER(?)
           ORDER BY r.is_open DESC, d.is_available DESC, CASE WHEN LOWER(d.name) = LOWER(?) THEN 0 ELSE 1 END, d.rating DESC
           LIMIT 1`
        )
        .get(user.city, `%${q}%`, q) as Record<string, unknown> | undefined;

      if (!dishRow) {
        dishRow = db
          .prepare(
            `SELECT d.* FROM dishes d
             JOIN restaurants r ON r.id = d.restaurant_id
             WHERE LOWER(d.name) LIKE LOWER(?)
             ORDER BY r.is_open DESC, d.is_available DESC, CASE WHEN LOWER(d.name) = LOWER(?) THEN 0 ELSE 1 END, d.rating DESC
             LIMIT 1`
          )
          .get(`%${q}%`, q) as Record<string, unknown> | undefined;
      }
    }
  }

  if (!dishRow) {
    return {
      ok: false,
      error: { code: 'DISH_NOT_FOUND', message: 'Could not find the requested dish.' },
    };
  }

  const restRow = db
    .prepare('SELECT * FROM restaurants WHERE id = ?')
    .get(String(dishRow.restaurant_id)) as Record<string, unknown> | undefined;

  if (!restRow) {
    return { ok: false, error: { code: 'RESTAURANT_NOT_FOUND', message: 'Restaurant not found.' } };
  }

  // Guardrail 1: Closed restaurant check
  if (!restRow.is_open) {
    return {
      ok: false,
      error: {
        code: 'RESTAURANT_CLOSED',
        message: `Blocked: "${restRow.name}" is currently closed (${restRow.opening_hours}) and cannot accept orders.`,
      },
    };
  }

  // Guardrail 2: Allergen + Diet + Availability checks IN CODE
  const dishAllergens: string[] = JSON.parse(String(dishRow.allergens_json || '[]'));
  const safety = checkDishSafety(user, {
    id: String(dishRow.id),
    name: String(dishRow.name),
    diet_type: String(dishRow.diet_type),
    is_jain: Boolean(dishRow.is_jain),
    allergens: dishAllergens,
    is_available: Boolean(dishRow.is_available),
  });

  if (!safety.safe) {
    return { ok: false, error: safety.violations[0] };
  }

  const qty = Math.round(Number(input.quantity ?? 1));
  const dishId = String(dishRow.id);
  const restId = String(restRow.id);

  // If quantity <= 0 in set_quantity mode, remove item
  if (input.set_quantity && qty <= 0) {
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND dish_id = ?').run(user.id, dishId);
    return {
      ok: true,
      cart: viewCart(user),
      message: `Removed "${dishRow.name}" from cart.`,
    };
  }

  if (qty <= 0) {
    return { ok: false, error: { code: 'INVALID_QUANTITY', message: 'Quantity must be at least 1.' } };
  }

  // Multi-outlet carts are supported by default; only clear when replace_cart=true
  if (input.replace_cart) {
    const existingOther = db
      .prepare('SELECT DISTINCT restaurant_id FROM cart_items WHERE user_id = ? AND restaurant_id != ?')
      .get(user.id, restId) as { restaurant_id: string } | undefined;
    if (existingOther) {
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(user.id);
    }
  }

  const existingItem = db
    .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND dish_id = ?')
    .get(user.id, dishId) as { id: string; quantity: number } | undefined;

  const now = new Date().toISOString();
  if (existingItem) {
    const newQty = input.set_quantity ? qty : existingItem.quantity + qty;
    db.prepare('UPDATE cart_items SET quantity = ?, added_at = ? WHERE id = ?').run(
      newQty,
      now,
      existingItem.id
    );
  } else {
    db.prepare(
      'INSERT INTO cart_items (id, user_id, restaurant_id, dish_id, quantity, added_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(`ci_${crypto.randomUUID()}`, user.id, restId, dishId, qty, now);
  }

  return {
    ok: true,
    cart: viewCart(user),
    message: `Added ${qty}x "${dishRow.name}" from "${restRow.name}" to your cart.`,
  };
}

export function updateCartItem(user: UserRow, dishId: string, quantity: number) {
  const db = getDb();
  const qty = Math.round(quantity);
  if (qty <= 0) {
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND dish_id = ?').run(user.id, dishId);
    return { ok: true, cart: viewCart(user), message: 'Item removed from cart.' };
  }
  const res = db
    .prepare('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND dish_id = ?')
    .run(qty, user.id, dishId);
  if (res.changes === 0) {
    return { ok: false, error: { code: 'CART_ITEM_NOT_FOUND', message: 'Dish is not in your cart.' } };
  }
  return { ok: true, cart: viewCart(user), message: `Updated quantity to ${qty}.` };
}

export function clearCart(user: UserRow) {
  const db = getDb();
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(user.id);
  return { ok: true, cart: viewCart(user), message: 'Cart cleared.' };
}

export function previewOrder(user: UserRow) {
  const cart = viewCart(user);
  if (cart.empty || !cart.restaurant) {
    return {
      ok: false as const,
      error: { code: 'EMPTY_CART' as const, message: 'Cannot preview an empty cart.' },
    };
  }

  const closedOutlet = cart.restaurants.find((r) => !r.is_open);
  if (closedOutlet || !cart.restaurant.is_open) {
    const targetName = closedOutlet?.name || cart.restaurant.name;
    return {
      ok: false as const,
      error: {
        code: 'RESTAURANT_CLOSED' as const,
        message: `Blocked: "${targetName}" is currently closed.`,
      },
    };
  }

  // Re-verify all items in code
  for (const item of cart.items) {
    const safety = checkDishSafety(user, {
      id: item.dish_id,
      name: item.name,
      diet_type: item.diet_type,
      is_jain: item.is_jain,
      allergens: item.allergens,
      is_available: true,
    });
    if (!safety.safe) {
      return { ok: false as const, error: safety.violations[0] };
    }
  }

  const db = getDb();
  const confirmationId = `conf_${crypto.randomBytes(12).toString('hex')}`;
  const cartHash = computeCartHash(user.id);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 1000 * 60 * 10); // 10 min TTL
  const requiresHighValueAck = cart.total > HIGH_VALUE_THRESHOLD_INR;

  db.prepare(`
    INSERT INTO order_confirmations (
      id, user_id, restaurant_id, cart_hash, subtotal, delivery_fee,
      taxes, total, requires_high_value_ack, used, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    confirmationId,
    user.id,
    cart.restaurant.id,
    cartHash,
    cart.subtotal,
    cart.delivery_fee,
    cart.taxes,
    cart.total,
    requiresHighValueAck ? 1 : 0,
    expiresAt.toISOString(),
    now.toISOString()
  );

  return {
    ok: true as const,
    confirmation_id: confirmationId,
    expires_at: expiresAt.toISOString(),
    delivery_address: user.address,
    restaurant: cart.restaurant,
    items: cart.items,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    taxes: cart.taxes,
    total: cart.total,
    eta_mins: cart.eta_mins,
    user_budget: user.budget,
    exceeds_user_budget: cart.exceeds_user_budget,
    requires_high_value_confirmation: requiresHighValueAck,
    high_value_threshold: HIGH_VALUE_THRESHOLD_INR,
    notice: requiresHighValueAck
      ? `Total ₹${cart.total} exceeds ₹${HIGH_VALUE_THRESHOLD_INR}. Explicit high-value confirmation (confirm_high_value: true) is required to place this order.`
      : 'Show this order summary to the user and wait for explicit confirmation ("yes") before calling place_order.',
  };
}

export function placeOrder(
  user: UserRow,
  confirmationId: string,
  confirmHighValue = false
) {
  if (!confirmationId || typeof confirmationId !== 'string') {
    return {
      ok: false as const,
      error: {
        code: 'INVALID_CONFIRMATION_ID' as const,
        message: 'place_order requires a valid confirmation_id obtained from preview_order.',
      },
    };
  }

  const db = getDb();
  const conf = db
    .prepare('SELECT * FROM order_confirmations WHERE id = ? AND user_id = ?')
    .get(confirmationId.trim(), user.id) as Record<string, unknown> | undefined;

  if (!conf) {
    return {
      ok: false as const,
      error: {
        code: 'INVALID_CONFIRMATION_ID' as const,
        message: 'Invalid confirmation_id or it does not belong to your account. Run preview_order first.',
      },
    };
  }

  if (Number(conf.used) === 1) {
    return {
      ok: false as const,
      error: {
        code: 'INVALID_CONFIRMATION_ID' as const,
        message: 'This confirmation_id has already been used. Run preview_order again.',
      },
    };
  }

  if (new Date(String(conf.expires_at)).getTime() < Date.now()) {
    return {
      ok: false as const,
      error: {
        code: 'INVALID_CONFIRMATION_ID' as const,
        message: 'This confirmation_id has expired. Run preview_order again.',
      },
    };
  }

  const currentCartHash = computeCartHash(user.id);
  if (currentCartHash !== String(conf.cart_hash)) {
    return {
      ok: false as const,
      error: {
        code: 'INVALID_CONFIRMATION_ID' as const,
        message: 'Cart changed after preview_order. Please run preview_order again for an updated confirmation_id.',
      },
    };
  }

  const cart = viewCart(user);
  if (cart.empty || !cart.restaurant) {
    return {
      ok: false as const,
      error: { code: 'EMPTY_CART' as const, message: 'Cart is empty.' },
    };
  }

  const closedOrderOutlet = cart.restaurants.find((r) => !r.is_open);
  if (closedOrderOutlet || !cart.restaurant.is_open) {
    const targetName = closedOrderOutlet?.name || cart.restaurant.name;
    return {
      ok: false as const,
      error: {
        code: 'RESTAURANT_CLOSED' as const,
        message: `Blocked: "${targetName}" is closed and cannot accept orders.`,
      },
    };
  }

  for (const item of cart.items) {
    const safety = checkDishSafety(user, {
      id: item.dish_id,
      name: item.name,
      diet_type: item.diet_type,
      is_jain: item.is_jain,
      allergens: item.allergens,
      is_available: true,
    });
    if (!safety.safe) {
      return { ok: false as const, error: safety.violations[0] };
    }
  }

  // Guardrail: > ₹2,000 requires explicit high-value re-confirmation
  if (cart.total > HIGH_VALUE_THRESHOLD_INR && !confirmHighValue) {
    return {
      ok: false as const,
      error: {
        code: 'HIGH_VALUE_CONFIRMATION_REQUIRED' as const,
        message: `High-value guardrail: Order total ₹${cart.total} exceeds ₹${HIGH_VALUE_THRESHOLD_INR}. Ask the user to confirm spending over ₹${HIGH_VALUE_THRESHOLD_INR}, then call place_order with confirm_high_value=true.`,
      },
    };
  }

  const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
  const now = new Date().toISOString();
  const statusHistory = [{ status: 'PLACED', timestamp: now }];

  db.exec('BEGIN');
  try {
    const markUsed = db
      .prepare('UPDATE order_confirmations SET used = 1 WHERE id = ? AND used = 0')
      .run(confirmationId.trim());
    if (markUsed.changes !== 1) {
      throw new Error('CONFIRMATION_RACE');
    }

    db.prepare(`
      INSERT INTO orders (
        id, user_id, restaurant_id, restaurant_name, items_json,
        subtotal, delivery_fee, taxes, total, eta_mins, status,
        status_history_json, delivery_address, confirmation_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED', ?, ?, ?, ?, ?)
    `).run(
      orderId,
      user.id,
      cart.restaurant.id,
      cart.restaurant.name,
      JSON.stringify(cart.items),
      cart.subtotal,
      cart.delivery_fee,
      cart.taxes,
      cart.total,
      cart.eta_mins,
      JSON.stringify(statusHistory),
      user.address,
      confirmationId.trim(),
      now,
      now
    );

    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(user.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const order = getOrderById(user.id, orderId)!;
  orderEvents.emit('order_update', { userId: user.id, order });

  return {
    ok: true as const,
    order,
    message: `Order ${orderId} placed at ${cart.restaurant.name}! Estimated delivery in ${cart.eta_mins} mins.`,
  };
}

export function formatOrderRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    restaurant_id: String(row.restaurant_id),
    restaurant_name: String(row.restaurant_name),
    items: JSON.parse(String(row.items_json || '[]')),
    subtotal: Number(row.subtotal),
    delivery_fee: Number(row.delivery_fee),
    taxes: Number(row.taxes),
    total: Number(row.total),
    eta_mins: Number(row.eta_mins),
    status: String(row.status) as OrderStatus,
    status_history: JSON.parse(String(row.status_history_json || '[]')) as Array<{
      status: OrderStatus;
      timestamp: string;
    }>,
    delivery_address: String(row.delivery_address),
    confirmation_id: String(row.confirmation_id),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function syncOrderProgressForRow(row: Record<string, unknown>): Record<string, unknown> {
  if (!process.env.VERCEL) return row;
  const cur = String(row.status) as OrderStatus;
  if (cur === 'DELIVERED' || cur === 'CANCELLED') return row;

  const createdMs = new Date(String(row.created_at)).getTime();
  const intervalMs = Number(process.env.ORDER_SIMULATOR_INTERVAL_MS || 7000);
  const targetIdx = Math.min(
    ORDER_LIFECYCLE.length - 1,
    Math.floor(Math.max(0, Date.now() - createdMs) / intervalMs)
  );
  const curIdx = ORDER_LIFECYCLE.indexOf(cur);
  if (curIdx === -1 || targetIdx <= curIdx) return row;

  const history = JSON.parse(String(row.status_history_json || '[]')) as Array<{
    status: OrderStatus;
    timestamp: string;
  }>;
  for (let i = curIdx + 1; i <= targetIdx; i++) {
    history.push({
      status: ORDER_LIFECYCLE[i],
      timestamp: new Date(createdMs + i * intervalMs).toISOString(),
    });
  }
  const nextStatus = ORDER_LIFECYCLE[targetIdx];
  const now = new Date().toISOString();
  getDb()
    .prepare('UPDATE orders SET status = ?, status_history_json = ?, updated_at = ? WHERE id = ?')
    .run(nextStatus, JSON.stringify(history), now, String(row.id));

  return {
    ...row,
    status: nextStatus,
    status_history_json: JSON.stringify(history),
    updated_at: now,
  };
}

export function getOrderById(userId: string, orderId: string) {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(orderId, userId) as Record<string, unknown> | undefined;
  return row ? formatOrderRow(syncOrderProgressForRow(row)) : null;
}

export function listUserOrders(userId: string) {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(userId) as Record<string, unknown>[];
  return rows.map((r) => formatOrderRow(syncOrderProgressForRow(r)));
}

export function trackOrder(user: UserRow, orderId?: string) {
  const db = getDb();
  let row: Record<string, unknown> | undefined;
  if (orderId) {
    row = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(orderId, user.id) as Record<string, unknown> | undefined;
  } else {
    row = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(user.id) as Record<string, unknown> | undefined;
  }

  if (!row) {
    return {
      ok: false as const,
      error: { code: 'ORDER_NOT_FOUND', message: 'No matching order found for your account.' },
    };
  }

  return { ok: true as const, order: formatOrderRow(syncOrderProgressForRow(row)) };
}

export function cancelOrder(user: UserRow, orderId?: string) {
  const db = getDb();
  let row: Record<string, unknown> | undefined;
  if (orderId) {
    row = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(orderId, user.id) as Record<string, unknown> | undefined;
  } else {
    row = db
      .prepare(
        "SELECT * FROM orders WHERE user_id = ? AND status NOT IN ('DELIVERED', 'CANCELLED') ORDER BY created_at DESC LIMIT 1"
      )
      .get(user.id) as Record<string, unknown> | undefined;
  }

  if (!row) {
    return {
      ok: false as const,
      error: { code: 'ORDER_NOT_FOUND', message: 'No active cancellable order found.' },
    };
  }

  const currentStatus = String(row.status) as OrderStatus;
  if (currentStatus === 'OUT_FOR_DELIVERY' || currentStatus === 'DELIVERED') {
    return {
      ok: false as const,
      error: {
        code: 'CANNOT_CANCEL',
        message: `Cannot cancel order ${row.id} because it is already ${currentStatus}.`,
      },
    };
  }
  if (currentStatus === 'CANCELLED') {
    return {
      ok: false as const,
      error: { code: 'ALREADY_CANCELLED', message: `Order ${row.id} is already cancelled.` },
    };
  }

  const history = JSON.parse(String(row.status_history_json || '[]')) as Array<{
    status: OrderStatus;
    timestamp: string;
  }>;
  const now = new Date().toISOString();
  history.push({ status: 'CANCELLED', timestamp: now });

  db.prepare("UPDATE orders SET status = 'CANCELLED', status_history_json = ?, updated_at = ? WHERE id = ?").run(
    JSON.stringify(history),
    now,
    String(row.id)
  );

  const updated = getOrderById(user.id, String(row.id))!;
  orderEvents.emit('order_update', { userId: user.id, order: updated });
  return { ok: true as const, order: updated, message: `Order ${updated.id} has been cancelled.` };
}

export function advanceActiveOrdersTick() {
  const db = getDb();
  const activeRows = db
    .prepare(
      "SELECT * FROM orders WHERE status IN ('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY')"
    )
    .all() as Record<string, unknown>[];

  const now = new Date().toISOString();
  for (const row of activeRows) {
    const cur = String(row.status) as OrderStatus;
    const idx = ORDER_LIFECYCLE.indexOf(cur);
    if (idx === -1 || idx >= ORDER_LIFECYCLE.length - 1) continue;

    const next = ORDER_LIFECYCLE[idx + 1];
    const history = JSON.parse(String(row.status_history_json || '[]')) as Array<{
      status: OrderStatus;
      timestamp: string;
    }>;
    history.push({ status: next, timestamp: now });

    db.prepare('UPDATE orders SET status = ?, status_history_json = ?, updated_at = ? WHERE id = ?').run(
      next,
      JSON.stringify(history),
      now,
      String(row.id)
    );

    const updated = formatOrderRow({
      ...row,
      status: next,
      status_history_json: JSON.stringify(history),
      updated_at: now,
    });
    orderEvents.emit('order_update', { userId: updated.user_id, order: updated });
  }
}

export function startOrderSimulator(intervalMs = Number(process.env.ORDER_SIMULATOR_INTERVAL_MS || 6000)) {
  const timer = setInterval(() => {
    try {
      advanceActiveOrdersTick();
    } catch (err) {
      console.error('Order simulator tick failed:', err);
    }
  }, intervalMs);
  timer.unref();
  return timer;
}

/**
 * G2: Preference memory from past orders ("your usual from Meghana's?")
 */
export function getUserPreferences(userId: string) {
  const orders = listUserOrders(userId).filter((o) => o.status !== 'CANCELLED');
  if (orders.length === 0) {
    return { has_history: false, usual_orders: [] };
  }

  const byRestaurant = new Map<
    string,
    {
      restaurant_id: string;
      restaurant_name: string;
      order_count: number;
      last_ordered_at: string;
      usual_items: Array<{ dish_id: string; name: string; quantity: number }>;
    }
  >();

  for (const o of orders) {
    const existing = byRestaurant.get(o.restaurant_id);
    if (!existing) {
      byRestaurant.set(o.restaurant_id, {
        restaurant_id: o.restaurant_id,
        restaurant_name: o.restaurant_name,
        order_count: 1,
        last_ordered_at: o.created_at,
        usual_items: o.items.map((it: { dish_id: string; name: string; quantity: number }) => ({
          dish_id: it.dish_id,
          name: it.name,
          quantity: it.quantity,
        })),
      });
    } else {
      existing.order_count += 1;
    }
  }

  return {
    has_history: true,
    usual_orders: Array.from(byRestaurant.values()).sort((a, b) => b.order_count - a.order_count),
  };
}
