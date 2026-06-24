import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { upsertScriptFromTebex, fetchTebexProduct } from '../tebex.js';

const router = Router();

function verifySignature(req) {
  const secret = process.env.TEBEX_WEBHOOK_SECRET;
  if (!secret) return true;
  const signature = req.headers['x-tebex-signature'] || req.headers['x-webhook-signature'] || '';
  return signature === secret;
}

function handlePurchase(req, res) {
  const { type, subject } = req.body;
  const order = subject || req.body.order || {};
  const customer = order.customer || {};

  const orderId = uuidv4();
  const customerEmail = customer.email || 'unknown@tebex.io';
  const customerName = customer.name || customer.username || 'Tebex Customer';
  const amount = parseFloat(order.total) || parseFloat(order.amount) || 0;
  const tebexOrderId = order.id || order.transaction || 'unknown';
  const items = order.items || req.body.items || [];

  db.prepare('INSERT INTO orders (id, customer_email, customer_name, amount, tebex_order_id, status) VALUES (?, ?, ?, ?, ?, ?)').run(
    orderId, customerEmail, customerName, amount, String(tebexOrderId), 'completed'
  );

  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(customerEmail);
  for (const item of items) {
    const tebexProductId = item.id || item.product_id;
    let scriptId = item.script_id || '';

    if (!scriptId && tebexProductId) {
      const local = db.prepare('SELECT id FROM scripts WHERE tebex_product_id = ?').get(String(tebexProductId));
      if (local) scriptId = local.id;
    }

    if (scriptId && user) {
      const key = `NGM-${Math.random().toString(36).substr(2, 8).toUpperCase()}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
      db.prepare('INSERT INTO licenses (id, user_id, script_id, license_key, status, issued_at, tebex_order_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        uuidv4(), user.id, String(scriptId), key, 'active', new Date().toISOString(), String(tebexOrderId)
      );
      db.prepare('UPDATE scripts SET sales_count = sales_count + 1 WHERE id = ?').run(String(scriptId));
    }
  }

  return res.json({ success: true, order_id: orderId });
}

async function handleProductEvent(req, res) {
  const { type, subject } = req.body;
  const product = subject || req.body.product || {};

  if (!product || !product.id) {
    return res.json({ status: 'ignored', reason: 'no product data' });
  }

  if (type === 'product.deleted') {
    db.prepare('DELETE FROM scripts WHERE tebex_product_id = ?').run(String(product.id));
    return res.json({ success: true, action: 'deleted' });
  }

  if (type === 'product.created' || type === 'product.updated' || type === 'product.changed') {
    const script = upsertScriptFromTebex(product);
    return res.json({ success: true, action: type === 'product.created' ? 'created' : 'updated', script_id: script.id });
  }

  res.json({ status: 'ignored' });
}

router.post('/tebex', (req, res) => {
  if (!verifySignature(req)) return res.status(401).json({ error: 'Invalid signature' });

  const { type } = req.body;

  if (type === 'PURCHASE_COMPLETE' || type === 'payment.completed') {
    return handlePurchase(req, res);
  }

  if (type === 'product.created' || type === 'product.updated' || type === 'product.deleted' || type === 'product.changed') {
    return handleProductEvent(req, res);
  }

  res.json({ status: 'ignored' });
});

router.post('/tebex/webhook', (req, res) => {
  if (!verifySignature(req)) return res.status(401).json({ error: 'Invalid signature' });

  const { type } = req.body;

  if (type === 'PURCHASE_COMPLETE' || type === 'payment.completed') {
    return handlePurchase(req, res);
  }

  if (type === 'product.created' || type === 'product.updated' || type === 'product.deleted' || type === 'product.changed') {
    return handleProductEvent(req, res);
  }

  res.json({ status: 'ignored' });
});

export default router;
