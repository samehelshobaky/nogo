import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { authMiddleware, adminMiddleware } from '../middleware.js';

const router = Router();

router.get('/', authMiddleware, (req, res) => {
  if (req.user.role === 'admin') {
    const rows = db.prepare('SELECT * FROM licenses ORDER BY created_date DESC').all();
    return res.json(rows);
  }
  const rows = db.prepare('SELECT * FROM licenses WHERE user_id = ? ORDER BY created_date DESC').all(req.user.id);
  res.json(rows);
});

router.post('/', authMiddleware, (req, res) => {
  const { script_id } = req.body;
  const key = `NGM-${Math.random().toString(36).substr(2, 8).toUpperCase()}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
  const id = uuidv4();
  db.prepare('INSERT INTO licenses (id, user_id, script_id, license_key, status, issued_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    id, req.user.id, script_id, key, 'active', new Date().toISOString()
  );
  const lic = db.prepare('SELECT * FROM licenses WHERE id = ?').get(id);
  res.status(201).json(lic);
});

router.put('/:id', authMiddleware, adminMiddleware, (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE licenses SET status=? WHERE id=?').run(status, req.params.id);
  const lic = db.prepare('SELECT * FROM licenses WHERE id = ?').get(req.params.id);
  res.json(lic);
});

export default router;
