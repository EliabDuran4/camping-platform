require('dotenv').config(); // ← debe ser la primera línea
const express = require('express');
const cors    = require('cors');

const campingRoutes = require('./routes/campingRoutes');

const app  = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

app.use('/api/campings', campingRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'camping-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 camping-service corriendo en puerto ${PORT}`);
});