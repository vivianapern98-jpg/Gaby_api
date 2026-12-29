const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./src/config/db');
const authRoutes = require('./src/routes/auth.routes');
const errorHandler = require('./src/middleware/error.handle');
const catalogoRoutes = require('./src/routes/catalogo.routes');
const carritoRoutes = require('./src/routes/carrito.routes');
const ordenRoutes = require('./src/routes/orden.routes');
const apartadoRoutes = require('./src/routes/apartado.routes');
const pagoRoutes = require('./src/routes/pago.routes');

const app = express();
const PORT = Number(process.env.PORT || 3002);

app.use(cors());
app.use(express.json());

app.get('/health', async function (req, res, next) {
  try {
    await pool.query('SELECT 1');
    return res.status(200).json({ ok: true, db: 'connected' });
  } catch (err) {
    return next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use(errorHandler);
app.use('/api/catalogo', catalogoRoutes);
app.use('/api/carrrito', carritoRoutes);
app.use('/api/orden', ordenRoutes);
app.use('/api/apartado', apartadoRoutes);
app.use('/api/pago', pagoRoutes);

app.listen(PORT, function () {
  console.log(`Gabys_api escuchando en http://localhost:${PORT}`);
});
