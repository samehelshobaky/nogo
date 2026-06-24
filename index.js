import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import db from './db.js';
import { seedData } from './seed.js';
import authRoutes from './routes/auth.js';
import scriptsRoutes from './routes/scripts.js';
import categoriesRoutes from './routes/categories.js';
import reviewsRoutes from './routes/reviews.js';
import licensesRoutes from './routes/licenses.js';
import ordersRoutes from './routes/orders.js';
import siteContentRoutes from './routes/site-content.js';
import usersRoutes from './routes/users.js';
import webhooksRoutes from './routes/webhooks.js';
import tebexSyncRoutes from './routes/tebex-sync.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/scripts', scriptsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/licenses', licensesRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/site-content', siteContentRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/webhooks', webhooksRoutes);
app.use('/api/tebex', tebexSyncRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0' });
});

seedData();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
