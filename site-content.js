import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, adminMiddleware } from '../middleware.js';

const router = Router();

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM site_content').all();
  res.json(rows);
});

router.put('/:id', authMiddleware, adminMiddleware, (req, res) => {
  const { value } = req.body;
  db.prepare('UPDATE site_content SET value=? WHERE id=?').run(value, req.params.id);
  const item = db.prepare('SELECT * FROM site_content WHERE id = ?').get(req.params.id);
  res.json(item);
});

export default router;
