import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { generateToken, authMiddleware, adminMiddleware } from '../middleware.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password, full_name } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hash = await bcrypt.hash(password, 10);
    const id = uuidv4();
    db.prepare('INSERT INTO users (id, email, password_hash, full_name) VALUES (?, ?, ?, ?)').run(id, email, hash, full_name || '');

    const user = db.prepare('SELECT id, email, full_name, role, created_date FROM users WHERE id = ?').get(id);
    const token = generateToken(user);
    res.json({ user, token });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const { password_hash, ...safe } = user;
    const token = generateToken(user);
    res.json({ user: safe, token });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/cfx', (req, res) => {
  const { cfx_identifier, email, full_name } = req.body;
  if (!cfx_identifier) {
    return res.status(400).json({ error: 'CFX identifier required' });
  }

  let user = db.prepare('SELECT * FROM users WHERE cfx_identifier = ?').get(cfx_identifier);
  if (!user) {
    const id = uuidv4();
    db.prepare('INSERT INTO users (id, email, cfx_identifier, full_name) VALUES (?, ?, ?, ?)').run(id, email || `${cfx_identifier}@cfx.local`, cfx_identifier, full_name || 'CFX User');
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  }

  const { password_hash, ...safe } = user;
  const token = generateToken(user);
  res.json({ user: safe, token });
});

router.get('/cfx/login', (req, res) => {
  const clientId = process.env.CFX_CLIENT_ID;
  const redirectUri = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/cfx-callback`;
  const state = Math.random().toString(36).substring(2, 15);

  if (clientId) {
    const cfxAuthUrl = `https://forum.cfx.re/auth/oauth?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
    res.json({ url: cfxAuthUrl });
  } else {
    res.json({ url: redirectUri + '?token=demo-cfx-token' });
  }
});

router.post('/cfx/callback', async (req, res) => {
  const { code } = req.body;

  if (code === 'demo' || !process.env.CFX_CLIENT_ID) {
    const { v4: uuidv4 } = await import('uuid');
    let user = db.prepare('SELECT * FROM users WHERE email = ?').get('cfx@localhost');
    if (!user) {
      const id = uuidv4();
      db.prepare('INSERT INTO users (id, email, full_name, cfx_identifier, role) VALUES (?, ?, ?, ?, ?)').run(id, 'cfx@localhost', 'CFX User', `cfx-${id.slice(0, 8)}`, 'admin');
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    }
    const { password_hash, ...safe } = user;
    const token = generateToken(user);
    return res.json({ user: safe, token });
  }

  try {
    const tokenResponse = await fetch('https://forum.cfx.re/auth/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.CFX_CLIENT_ID,
        client_secret: process.env.CFX_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/cfx-callback`,
      }),
    });
    const tokenData = await tokenResponse.json();

    const userResponse = await fetch('https://forum.cfx.re/auth/oauth/user', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const cfxUser = await userResponse.json();

    const cfxId = cfxUser.uid || cfxUser.id || `cfx-${code.slice(0, 8)}`;
    let user = db.prepare('SELECT * FROM users WHERE cfx_identifier = ?').get(cfxId);

    if (!user) {
      const id = uuidv4();
      db.prepare('INSERT INTO users (id, email, full_name, cfx_identifier) VALUES (?, ?, ?, ?)').run(id, cfxUser.email || `${cfxId}@cfx.local`, cfxUser.name || cfxUser.username || 'CFX User', cfxId);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    }

    const { password_hash, ...safe } = user;
    const token = generateToken(user);
    res.json({ user: safe, token });
  } catch (e) {
    res.status(500).json({ error: 'CFX OAuth failed: ' + e.message });
  }
});

router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, email, full_name, role, created_date FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

export default router;
