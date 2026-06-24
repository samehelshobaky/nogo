import initSqlJs from 'sql.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_URL || path.join(__dirname, '..', 'data.db');

class Statement {
  constructor(sqlDb, sql) {
    this.sqlDb = sqlDb;
    this.sql = sql;
    this._stmt = null;
  }

  _ensure() {
    if (!this._stmt) this._stmt = this.sqlDb.prepare(this.sql);
    return this._stmt;
  }

  get(...params) {
    const stmt = this._ensure();
    if (params.length) stmt.bind(params);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.reset();
      return row;
    }
    stmt.reset();
    return undefined;
  }

  all(...params) {
    const stmt = this._ensure();
    if (params.length) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.reset();
    return rows;
  }

  run(...params) {
    if (params.length) {
      this.sqlDb.run(this.sql, params);
    } else {
      this.sqlDb.run(this.sql);
    }
    return { changes: this.sqlDb.getRowsModified() };
  }
}

class Database {
  constructor(sqlDb, filePath) {
    this.sqlDb = sqlDb;
    this.filePath = filePath;
  }

  prepare(sql) {
    return new Statement(this.sqlDb, sql);
  }

  run(sql, params = []) {
    this.sqlDb.run(sql, params);
    return { changes: this.sqlDb.getRowsModified() };
  }

  exec(sql) {
    this.sqlDb.exec(sql);
  }

  transaction(fn) {
    return (...args) => {
      this.sqlDb.run('BEGIN');
      try {
        const result = fn(...args);
        this.sqlDb.run('COMMIT');
        return result;
      } catch (e) {
        this.sqlDb.run('ROLLBACK');
        throw e;
      }
    };
  }

  pragma(str) {
    this.sqlDb.run(`PRAGMA ${str}`);
  }

  close() {
    if (this.filePath) {
      const data = this.sqlDb.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(this.filePath, buffer);
    }
    this.sqlDb.close();
  }
}

// --- Initialize DB synchronously at module level ---
const SQL = await initSqlJs();
let sqlDb;
if (fs.existsSync(dbPath)) {
  const fileBuffer = fs.readFileSync(dbPath);
  sqlDb = new SQL.Database(fileBuffer);
} else {
  sqlDb = new SQL.Database();
}

const db = new Database(sqlDb, dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    password_hash TEXT,
    full_name TEXT,
    role TEXT DEFAULT 'user',
    cfx_identifier TEXT UNIQUE,
    created_date TEXT DEFAULT (datetime('now')),
    updated_date TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scripts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    short_description TEXT,
    images TEXT,
    video_embed_url TEXT,
    price REAL DEFAULT 0,
    original_price REAL,
    tebex_url TEXT,
    category TEXT,
    framework TEXT DEFAULT 'QBCore',
    ref_code TEXT,
    featured INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    version TEXT DEFAULT '1.0.0',
    tags TEXT,
    features TEXT,
    requirements TEXT,
    status TEXT DEFAULT 'active',
    sales_count INTEGER DEFAULT 0,
    is_free INTEGER DEFAULT 0,
    tebex_product_id TEXT,
    created_date TEXT DEFAULT (datetime('now')),
    updated_date TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE,
    icon TEXT,
    sort_order INTEGER DEFAULT 0,
    active INTEGER DEFAULT 1,
    created_date TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    script_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    user_name TEXT,
    rating INTEGER NOT NULL,
    body TEXT,
    verified_purchase INTEGER DEFAULT 0,
    status TEXT DEFAULT 'published',
    created_date TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS licenses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    script_id TEXT NOT NULL,
    license_key TEXT NOT NULL,
    status TEXT DEFAULT 'active',
    issued_at TEXT,
    tebex_order_id TEXT,
    notes TEXT,
    created_date TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    script_id TEXT,
    tebex_order_id TEXT,
    amount REAL,
    status TEXT DEFAULT 'completed',
    customer_email TEXT,
    customer_name TEXT,
    created_date TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS site_content (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL,
    value TEXT,
    label TEXT,
    section TEXT,
    created_date TEXT DEFAULT (datetime('now'))
  );
`);

// Seed default site content if empty
const count = db.prepare('SELECT COUNT(*) as c FROM site_content').get();
if (count.c === 0) {
  const defaults = [
    ['sc_hero_headline', 'hero_headline', 'DOMINATE YOUR SERVER', 'Main Hero Headline', 'hero'],
    ['sc_hero_subheadline', 'hero_subheadline', 'Premium QBCore scripts engineered for FiveM server architects.', 'Hero Subheadline', 'hero'],
    ['sc_hero_cta_primary', 'hero_cta_primary', 'BROWSE SCRIPTS', 'Hero CTA Primary', 'hero'],
    ['sc_hero_cta_secondary', 'hero_cta_secondary', 'VIEW FEATURED', 'Hero CTA Secondary', 'hero'],
    ['sc_stat_scripts', 'stat_scripts', '25+', 'Scripts Count', 'stats'],
    ['sc_stat_customers', 'stat_customers', '500+', 'Customers Count', 'stats'],
    ['sc_stat_uptime', 'stat_uptime', '99.9%', 'Uptime', 'stats'],
    ['sc_stat_api_status', 'stat_api_status', 'Operational', 'API Status', 'stats'],
    ['sc_discord_url', 'discord_url', 'https://discord.gg/nogomia', 'Discord URL', 'social'],
    ['sc_twitter_url', 'twitter_url', 'https://x.com/nogomiastudio', 'Twitter URL', 'social'],
    ['sc_telegram_url', 'telegram_url', 'https://t.me/nogomiastudio', 'Telegram URL', 'social'],
    ['sc_facebook_url', 'facebook_url', 'https://facebook.com/nogomiastudio', 'Facebook URL', 'social'],
    ['sc_support_email', 'support_email', 'support@nogomia.studio', 'Support Email', 'support'],
    ['sc_footer_copyright', 'footer_copyright', 'Copyright \u00a9 2025 \u2014 NOGOMIA.STUDIO', 'Footer Copyright', 'footer'],
    ['sc_cfx_login_url', 'cfx_login_url', 'https://cfx.re/', 'CFX Login URL', 'auth'],
  ];

  const tx = db.transaction(() => {
    for (const [id, key, value, label, section] of defaults) {
      db.run('INSERT INTO site_content (id, key, value, label, section) VALUES (?, ?, ?, ?, ?)', [id, key, value, label, section]);
    }
  });
  tx();
}

process.on('exit', () => db.close());
process.on('SIGINT', () => { db.close(); process.exit(); });
process.on('SIGTERM', () => { db.close(); process.exit(); });

export default db;
