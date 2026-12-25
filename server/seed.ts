import { getDb, seedDatabase } from './db.js';

const db = getDb();
seedDatabase(db);
const restCount = (db.prepare('SELECT COUNT(*) as c FROM restaurants').get() as { c: number }).c;
const dishCount = (db.prepare('SELECT COUNT(*) as c FROM dishes').get() as { c: number }).c;
console.log(`Database seeded successfully: ${restCount} restaurants, ${dishCount} dishes.`);
