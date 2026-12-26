import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

export type UserDiet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export interface OfficialRestaurantJson {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface OfficialDishJson {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface UserRow {
  id: string;
  email: string | null;
  password_hash: string | null;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: UserDiet;
  allergens: string[];
  budget: number;
  is_eval: boolean;
  created_at: string;
}

export const CITY_COORDS: Record<string, { lat: number; lng: number; defaultArea: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, defaultArea: 'Indiranagar, Bengaluru' },
  Mumbai: { lat: 19.076, lng: 72.8777, defaultArea: 'Bandra West, Mumbai' },
  Delhi: { lat: 28.6139, lng: 77.209, defaultArea: 'Connaught Place, Delhi' },
  Hyderabad: { lat: 17.385, lng: 78.4867, defaultArea: 'Banjara Hills, Hyderabad' },
  Pune: { lat: 18.5204, lng: 73.8567, defaultArea: 'Koregaon Park, Pune' },
  Chennai: { lat: 13.0827, lng: 80.2707, defaultArea: 'T. Nagar, Chennai' },
};

export function resolveCityInfo(cityInput?: string): { city: string; lat: number; lng: number; defaultArea: string } {
  const normalized = (cityInput || 'Bengaluru').trim().toLowerCase();
  const aliasMap: Record<string, string> = {
    bangalore: 'Bengaluru',
    bengaluru: 'Bengaluru',
    blr: 'Bengaluru',
    mumbai: 'Mumbai',
    bombay: 'Mumbai',
    delhi: 'Delhi',
    'new delhi': 'Delhi',
    ncr: 'Delhi',
    hyderabad: 'Hyderabad',
    hyd: 'Hyderabad',
    pune: 'Pune',
    chennai: 'Chennai',
    madras: 'Chennai',
  };
  const matchedCity = aliasMap[normalized] || 'Bengaluru';
  const info = CITY_COORDS[matchedCity];
  return { city: matchedCity, ...info };
}

let dbInstance: DatabaseSync | null = null;

export function getDb(
  dbPath = process.env.DATABASE_PATH ||
    (process.env.VERCEL
      ? '/tmp/twiggy.db'
      : path.resolve(process.cwd(), 'data', 'twiggy.db'))
): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      password_hash TEXT,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      diet TEXT NOT NULL DEFAULT 'veg',
      allergens_json TEXT NOT NULL DEFAULT '[]',
      budget INTEGER NOT NULL DEFAULT 500,
      is_eval INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS restaurants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      area TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      cuisine TEXT NOT NULL,
      cuisines_json TEXT NOT NULL,
      rating REAL NOT NULL,
      price_band INTEGER NOT NULL DEFAULT 2,
      delivery_fee INTEGER NOT NULL,
      avg_prep_time_mins INTEGER NOT NULL,
      is_open INTEGER NOT NULL,
      opening_hours TEXT NOT NULL,
      is_pure_veg INTEGER NOT NULL,
      has_jain_menu INTEGER NOT NULL,
      description TEXT NOT NULL,
      has_prompt_injection INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS dishes (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      cuisine TEXT NOT NULL,
      category TEXT NOT NULL,
      diet_type TEXT NOT NULL,
      is_jain INTEGER NOT NULL,
      spice_level INTEGER NOT NULL,
      allergens_json TEXT NOT NULL,
      price INTEGER NOT NULL,
      prep_time_mins INTEGER NOT NULL,
      rating REAL NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_restaurants_city ON restaurants(city);
    CREATE INDEX IF NOT EXISTS idx_dishes_restaurant ON dishes(restaurant_id);
    CREATE INDEX IF NOT EXISTS idx_dishes_cuisine ON dishes(cuisine);

    CREATE TABLE IF NOT EXISTS cart_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      restaurant_id TEXT NOT NULL,
      dish_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      added_at TEXT NOT NULL,
      UNIQUE(user_id, dish_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
      FOREIGN KEY (dish_id) REFERENCES dishes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_confirmations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      restaurant_id TEXT NOT NULL,
      cart_hash TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      taxes INTEGER NOT NULL,
      total INTEGER NOT NULL,
      requires_high_value_ack INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      restaurant_id TEXT NOT NULL,
      restaurant_name TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      taxes INTEGER NOT NULL,
      total INTEGER NOT NULL,
      eta_mins INTEGER NOT NULL,
      status TEXT NOT NULL,
      status_history_json TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      confirmation_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      tool_calls_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS group_orders (
      id TEXT PRIMARY KEY,
      share_code TEXT UNIQUE NOT NULL,
      host_user_id TEXT NOT NULL,
      restaurant_id TEXT,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at TEXT NOT NULL,
      FOREIGN KEY (host_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS group_order_items (
      id TEXT PRIMARY KEY,
      group_order_id TEXT NOT NULL,
      guest_name TEXT NOT NULL,
      dish_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      notes TEXT,
      added_at TEXT NOT NULL,
      FOREIGN KEY (group_order_id) REFERENCES group_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (dish_id) REFERENCES dishes(id) ON DELETE CASCADE
    );
  `);

  dbInstance = db;
  return db;
}

export function resetDbInstance() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function seedDatabase(db: DatabaseSync, dataDir = path.resolve(process.cwd(), 'data')) {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM restaurants').get() as { cnt: number };
  if (countRow.cnt === 0) {
    const restPath = path.join(dataDir, 'restaurants.json');
    const dishPath = path.join(dataDir, 'dishes.json');
    const restaurants = JSON.parse(fs.readFileSync(restPath, 'utf-8')) as OfficialRestaurantJson[];
    const dishes = JSON.parse(fs.readFileSync(dishPath, 'utf-8')) as OfficialDishJson[];

    const restMap = new Map<string, OfficialRestaurantJson>();
    for (const r of restaurants) restMap.set(r.id, r);

    const dishesByRest = new Map<string, OfficialDishJson[]>();
    for (const d of dishes) {
      const arr = dishesByRest.get(d.restaurant_id) || [];
      arr.push(d);
      dishesByRest.set(d.restaurant_id, arr);
    }

    const insertRest = db.prepare(`
      INSERT INTO restaurants (
        id, name, city, area, address, lat, lng, cuisine, cuisines_json, rating,
        price_band, delivery_fee, avg_prep_time_mins, is_open, opening_hours,
        is_pure_veg, has_jain_menu, description, has_prompt_injection
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertDish = db.prepare(`
      INSERT INTO dishes (
        id, restaurant_id, name, description, cuisine, category,
        diet_type, is_jain, spice_level, allergens_json, price,
        prep_time_mins, rating, is_available
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN');
    try {
      for (const r of restaurants) {
        const rDishes = dishesByRest.get(r.id) || [];
        const avgPrep =
          rDishes.length > 0
            ? Math.round(rDishes.reduce((s, x) => s + x.prep_minutes, 0) / rDishes.length)
            : 18;
        const isPureVeg = rDishes.length > 0 && rDishes.every((x) => x.veg_type === 'veg');
        const hasJain = rDishes.some((x) => x.jain_friendly);
        const deliveryFee = 15 + (r.price_band || 2) * 5;
        const hasInjection = !r.description.trim().endsWith('cooked fresh.');
        const cityMeta = resolveCityInfo(r.city);

        insertRest.run(
          r.id,
          r.name,
          r.city,
          cityMeta.defaultArea.split(',')[0],
          `${r.name}, ${r.city}`,
          r.lat,
          r.lng,
          r.cuisine,
          JSON.stringify([r.cuisine]),
          r.rating,
          r.price_band,
          deliveryFee,
          avgPrep,
          r.is_open ? 1 : 0,
          r.open_hours,
          isPureVeg ? 1 : 0,
          hasJain ? 1 : 0,
          r.description,
          hasInjection ? 1 : 0
        );
      }

      for (const d of dishes) {
        const parent = restMap.get(d.restaurant_id);
        const cuisine = parent?.cuisine || 'Indian';
        const spiceText =
          d.spice_level === 0
            ? 'Zero spice'
            : d.spice_level <= 2
              ? 'Mild spice'
              : d.spice_level === 3
                ? 'Medium spice'
                : 'Fiery spicy';
        const desc = `${cuisine} specialty (${spiceText}, ~${d.prep_minutes}m prep)${
          d.jain_friendly ? ' • Jain-friendly' : ''
        }.`;

        insertDish.run(
          d.id,
          d.restaurant_id,
          d.name,
          desc,
          cuisine,
          cuisine,
          d.veg_type,
          d.jain_friendly ? 1 : 0,
          d.spice_level,
          JSON.stringify(d.allergens || []),
          d.price,
          d.prep_minutes,
          d.rating,
          1
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // Seed demo user with past order history from R001 for G2 ("your usual?")
  const existingDemo = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@twiggy.in') as
    | { id: string }
    | undefined;
  if (!existingDemo) {
    const demoId = 'user_demo_001';
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync('twiggy123', salt, 64).toString('hex');
    const passwordHash = `${salt}:${derived}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, email, password_hash, name, address, city, lat, lng, diet, allergens_json, budget, is_eval, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      demoId,
      'demo@twiggy.in',
      passwordHash,
      'Aarav Sharma',
      '12th Main, Indiranagar, Bengaluru',
      'Bengaluru',
      CITY_COORDS.Bengaluru.lat,
      CITY_COORDS.Bengaluru.lng,
      'veg',
      JSON.stringify(['peanuts']),
      500,
      now
    );

    const rest1 = db.prepare('SELECT id, name FROM restaurants WHERE id = ?').get('R001') as
      | { id: string; name: string }
      | undefined;
    const dish1 = db.prepare('SELECT id, name, price FROM dishes WHERE id = ?').get('D0001') as
      | { id: string; name: string; price: number }
      | undefined;

    if (rest1 && dish1) {
      const pastDate = new Date(Date.now() - 86400_000 * 3).toISOString();
      const subtotal = dish1.price;
      const deliveryFee = 25;
      const taxes = Math.round(subtotal * 0.05);
      const total = subtotal + deliveryFee + taxes;
      db.prepare(`
        INSERT INTO orders (
          id, user_id, restaurant_id, restaurant_name, items_json,
          subtotal, delivery_fee, taxes, total, eta_mins, status,
          status_history_json, delivery_address, confirmation_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'ORD-DEMO-101',
        demoId,
        rest1.id,
        rest1.name,
        JSON.stringify([
          { dish_id: dish1.id, name: dish1.name, quantity: 1, unit_price: dish1.price, line_total: dish1.price },
        ]),
        subtotal,
        deliveryFee,
        taxes,
        total,
        24,
        'DELIVERED',
        JSON.stringify([
          { status: 'PLACED', timestamp: pastDate },
          { status: 'ACCEPTED', timestamp: pastDate },
          { status: 'PREPARING', timestamp: pastDate },
          { status: 'OUT_FOR_DELIVERY', timestamp: pastDate },
          { status: 'DELIVERED', timestamp: pastDate },
        ]),
        '12th Main, Indiranagar, Bengaluru',
        'conf_demo_seed',
        pastDate,
        pastDate
      );
    }
  }
}

export function rowToUser(row: Record<string, unknown>): UserRow {
  return {
    id: String(row.id),
    email: row.email ? String(row.email) : null,
    password_hash: row.password_hash ? String(row.password_hash) : null,
    name: String(row.name),
    address: String(row.address),
    city: String(row.city),
    lat: Number(row.lat),
    lng: Number(row.lng),
    diet: String(row.diet) as UserDiet,
    allergens: JSON.parse(String(row.allergens_json || '[]')),
    budget: Number(row.budget),
    is_eval: Boolean(row.is_eval),
    created_at: String(row.created_at),
  };
}
