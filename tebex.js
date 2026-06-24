import { v4 as uuidv4 } from 'uuid';
import db from './db.js';

const TEBEX_API = 'https://headless.tebex.io/api';

function getCredentials() {
  const publicToken = process.env.TEBEX_PUBLIC_TOKEN || '';
  const privateKey = process.env.TEBEX_API_KEY || '';
  if (!publicToken || !privateKey) throw new Error('TEBEX_PUBLIC_TOKEN and TEBEX_API_KEY must be set');
  return { publicToken, privateKey };
}

function basicAuthHeader(username, password) {
  return 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64');
}

export async function fetchTebexProducts() {
  const { publicToken, privateKey } = getCredentials();

  const res = await fetch(`${TEBEX_API}/accounts/${publicToken}/packages`, {
    headers: {
      Authorization: basicAuthHeader(publicToken, privateKey),
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Tebex API error: ${res.status} ${res.statusText}${text ? ' - ' + text.slice(0, 200) : ''}`);
  }

  const data = await res.json();
  return data.data || data || [];
}

export async function fetchTebexProduct(productId) {
  const { publicToken, privateKey } = getCredentials();

  const res = await fetch(`${TEBEX_API}/accounts/${publicToken}/packages/${productId}`, {
    headers: {
      Authorization: basicAuthHeader(publicToken, privateKey),
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) throw new Error(`Tebex API error: ${res.status}`);
  return res.json();
}

export async function fetchTebexCategories() {
  const { publicToken, privateKey } = getCredentials();

  const res = await fetch(`${TEBEX_API}/accounts/${publicToken}/categories`, {
    headers: {
      Authorization: basicAuthHeader(publicToken, privateKey),
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) throw new Error(`Tebex API error: ${res.status}`);
  const data = await res.json();
  return data.data || data || [];
}

export function tebexProductToScript(product) {
  const id = product.id || '';
  const name = product.name || product.title || 'Unknown Script';
  const description = product.description || product.short_description || '';
  const price = parseFloat(product.price?.amount || product.price || 0);
  const images = [];
  if (product.image?.url) images.push(product.image.url);
  if (product.images) {
    const imgArr = Array.isArray(product.images) ? product.images : [];
    imgArr.forEach(img => { if (img?.url) images.push(img.url); });
  }

  const category = product.category?.name || product.type || 'Misc';
  const tebexUrl = `https://www.tebex.io/checkout/${id}`;
  const isFree = price === 0;

  return {
    title: name,
    description: `# ${name}\n\n${description}`,
    short_description: description.slice(0, 150),
    images,
    tebex_url: tebexUrl,
    price,
    is_free: isFree,
    category,
    framework: 'QBCore',
    ref_code: `TEBEX-${id}`,
    status: 'active',
    version: '1.0.0',
    featured: false,
    sort_order: 0,
    sales_count: 0,
    features: [],
    requirements: [],
    tags: ['tebex'],
    tebex_product_id: String(id),
  };
}

export function upsertScriptFromTebex(tebexData) {
  const scriptData = tebexProductToScript(tebexData);
  const existing = db.prepare('SELECT id FROM scripts WHERE tebex_product_id = ?').get(String(tebexData.id));

  if (existing) {
    db.prepare(`UPDATE scripts SET title=?, description=?, short_description=?, images=?, price=?, tebex_url=?, category=?, tebex_product_id=?, updated_date=datetime('now') WHERE id=?`).run(
      scriptData.title, scriptData.description, scriptData.short_description,
      JSON.stringify(scriptData.images), scriptData.price, scriptData.tebex_url,
      scriptData.category, scriptData.tebex_product_id, existing.id
    );
    return db.prepare('SELECT * FROM scripts WHERE id = ?').get(existing.id);
  }

  const id = uuidv4();
  db.prepare(`INSERT INTO scripts (id, title, description, short_description, images, price, tebex_url, category, framework, ref_code, status, version, featured, sort_order, is_free, sales_count, features, requirements, tags, tebex_product_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, scriptData.title, scriptData.description, scriptData.short_description,
    JSON.stringify(scriptData.images), scriptData.price, scriptData.tebex_url,
    scriptData.category, scriptData.framework, scriptData.ref_code, scriptData.status,
    scriptData.version, scriptData.featured ? 1 : 0, scriptData.sort_order,
    scriptData.is_free ? 1 : 0, scriptData.sales_count,
    JSON.stringify(scriptData.features), JSON.stringify(scriptData.requirements),
    JSON.stringify(scriptData.tags), scriptData.tebex_product_id
  );

  return db.prepare('SELECT * FROM scripts WHERE id = ?').get(id);
}
