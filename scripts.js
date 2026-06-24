import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { authMiddleware, adminMiddleware } from '../middleware.js';

const router = Router();

router.get('/', (req, res) => {
  const { status, category, framework, featured, search, sort, limit } = req.query;
  let sql = 'SELECT * FROM scripts WHERE 1=1';
  const params = [];

  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (category && category !== 'all') { sql += ' AND category = ?'; params.push(category); }
  if (framework && framework !== 'all') { sql += ' AND framework = ?'; params.push(framework); }
  if (featured === 'true') { sql += ' AND featured = 1'; }
  if (search) { sql += ' AND (title LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  if (sort === '-price') sql += ' ORDER BY price DESC';
  else if (sort === 'price') sql += ' ORDER BY price ASC';
  else if (sort === '-sales_count') sql += ' ORDER BY sales_count DESC';
  else sql += ' ORDER BY created_date DESC';

  if (limit) sql += ' LIMIT ?';
  const rows = db.prepare(sql).all(...params, ...(limit ? [parseInt(limit)] : []));
  res.json(rows.map(mapScript));
});

router.get('/:id', (req, res) => {
  const script = db.prepare('SELECT * FROM scripts WHERE id = ?').get(req.params.id);
  if (!script) return res.status(404).json({ error: 'Not found' });
  res.json(mapScript(script));
});

router.post('/', authMiddleware, adminMiddleware, (req, res) => {
  const id = uuidv4();
  const data = req.body;
  db.prepare(`INSERT INTO scripts (id, title, description, short_description, images, video_embed_url, price, original_price, tebex_url, category, framework, ref_code, featured, sort_order, version, tags, features, requirements, status, is_free, sales_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, data.title, data.description || '', data.short_description || '',
    JSON.stringify(data.images || []), data.video_embed_url || '',
    data.price || 0, data.original_price || null, data.tebex_url || '',
    data.category || '', data.framework || 'QBCore', data.ref_code || '',
    data.featured ? 1 : 0, data.sort_order || 0, data.version || '1.0.0',
    JSON.stringify(data.tags || []), JSON.stringify(data.features || []),
    JSON.stringify(data.requirements || []), data.status || 'active',
    data.is_free ? 1 : 0, data.sales_count || 0
  );
  const script = db.prepare('SELECT * FROM scripts WHERE id = ?').get(id);
  res.status(201).json(mapScript(script));
});

router.put('/:id', authMiddleware, adminMiddleware, (req, res) => {
  const data = req.body;
  const existing = db.prepare('SELECT id FROM scripts WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  db.prepare(`UPDATE scripts SET title=?, description=?, short_description=?, images=?, video_embed_url=?, price=?, original_price=?, tebex_url=?, category=?, framework=?, ref_code=?, featured=?, sort_order=?, version=?, tags=?, features=?, requirements=?, status=?, is_free=?, updated_date=datetime('now') WHERE id=?`).run(
    data.title, data.description || '', data.short_description || '',
    JSON.stringify(data.images || []), data.video_embed_url || '',
    data.price || 0, data.original_price || null, data.tebex_url || '',
    data.category || '', data.framework || 'QBCore', data.ref_code || '',
    data.featured ? 1 : 0, data.sort_order || 0, data.version || '1.0.0',
    JSON.stringify(data.tags || []), JSON.stringify(data.features || []),
    JSON.stringify(data.requirements || []), data.status || 'active',
    data.is_free ? 1 : 0, req.params.id
  );
  const script = db.prepare('SELECT * FROM scripts WHERE id = ?').get(req.params.id);
  res.json(mapScript(script));
});

router.delete('/:id', authMiddleware, adminMiddleware, (req, res) => {
  db.prepare('DELETE FROM scripts WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

function mapScript(row) {
  if (!row) return null;
  return {
    ...row,
    featured: !!row.featured,
    is_free: !!row.is_free,
    images: safeJsonParse(row.images, []),
    tags: safeJsonParse(row.tags, []),
    features: safeJsonParse(row.features, []),
    requirements: safeJsonParse(row.requirements, []),
  };
}

function safeJsonParse(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

export default router;
