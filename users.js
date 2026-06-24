import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, adminMiddleware } from '../middleware.js';

const router = Router();

router.get('/', authMiddleware, adminMiddleware, (req, res) => {
  const rows = db.prepare('SELECT id, email, full_name, role, created_date FROM users ORDER BY created_date DESC').all();
  res.json(rows);
});

export default router;
