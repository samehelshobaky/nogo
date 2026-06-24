import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { authMiddleware } from '../middleware.js';

const router = Router();

router.get('/', (req, res) => {
  const { script_id, status } = req.query;
  let sql = 'SELECT * FROM reviews WHERE 1=1';
  const params = [];
  if (script_id) { sql += ' AND script_id = ?'; params.push(script_id); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY created_date DESC';
  res.json(db.prepare(sql).all(...params));
});

router.post('/', authMiddleware, (req, res) => {
  const { script_id, rating, body, user_name } = req.body;
  if (!script_id || !rating) {
    return res.status(400).json({ error: 'script_id and rating required' });
  }
  const id = uuidv4();
  db.prepare('INSERT INTO reviews (id, script_id, user_id, user_name, rating, body, verified_purchase, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, script_id, req.user.id, user_name || req.user.email, rating, body || '', 0, 'published'
  );
  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
  res.status(201).json(review);
});

export default router;
