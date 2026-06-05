const express = require('express');
const cors    = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Rutas
app.use('/api/auth', authRoutes);

// Health check — Azure lo usa para saber si el servicio está vivo
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'user-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 user-service corriendo en puerto ${PORT}`);
});