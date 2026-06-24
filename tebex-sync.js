import { Router } from 'express';
import { authMiddleware, adminMiddleware } from '../middleware.js';
import { fetchTebexProducts, upsertScriptFromTebex } from '../tebex.js';

const router = Router();

router.post('/sync', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const products = await fetchTebexProducts();
    const results = [];

    for (const product of products) {
      try {
        const script = upsertScriptFromTebex(product);
        results.push({ tebex_id: product.id, title: product.name, status: 'synced', local_id: script.id });
      } catch (e) {
        results.push({ tebex_id: product.id, title: product.name, status: 'error', error: e.message });
      }
    }

    const synced = results.filter(r => r.status === 'synced').length;
    res.json({ success: true, total: products.length, synced, results });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
