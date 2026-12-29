import cors from 'cors';
import express from 'express';
import { pool } from './config/db.js';
import { errorHandler } from './middleware/error.handle.js';
import apartadoRoutes from './routes/apartado.routes.js';
import authRoutes from './routes/auth.routes.js';
import carritoRoutes from './routes/carrito.routes.js';
import catalogoRoutes from './routes/catalogo.routes.js';
import ordenRoutes from './routes/orden.routes.js';
import pagoRoutes from './routes/pago.routes.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    return res.status(200).json({ ok: true, db: 'connected' });
  } catch (err) {
    return next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/catalogo', catalogoRoutes);
app.use('/api/carrito', carritoRoutes);
app.use('/api/orden', ordenRoutes);
app.use('/api/apartado', apartadoRoutes);
app.use('/api/pago', pagoRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use(errorHandler);

export default app;
