import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { authMiddleware, adminMiddleware } from '../middleware.js';

const router = Router();

router.get('/', (req, res) => {
  const { sort } = req.query;
  const order = sort || 'sort_order';
  const rows = db.prepare(`SELECT * FROM categories ORDER BY ${order}`).all();
  res.json(rows);
});

router.post('/', authMiddleware, adminMiddleware, (req, res) => {
  const id = uuidv4();
  const { name, slug, icon, sort_order, active } = req.body;
  db.prepare('INSERT INTO categories (id, name, slug, icon, sort_order, active) VALUES (?, ?, ?, ?, ?, ?)').run(id, name, slug, icon || '', sort_order || 0, active !== false ? 1 : 0);
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  res.status(201).json(cat);
});

router.put('/:id', authMiddleware, adminMiddleware, (req, res) => {
  const { name, slug, icon, sort_order, active } = req.body;
  db.prepare('UPDATE categories SET name=?, slug=?, icon=?, sort_order=?, active=? WHERE id=?').run(name, slug, icon || '', sort_order || 0, active !== false ? 1 : 0, req.params.id);
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  res.json(cat);
});

router.delete('/:id', authMiddleware, adminMiddleware, (req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
