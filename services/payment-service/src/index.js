require('dotenv').config(); // ← debe ser la primera línea
const express = require('express');
const cors    = require('cors');

const paymentRoutes = require('./routes/paymentRoutes');

const app  = express();
const PORT = process.env.PORT || 3004;

app.use(cors());
app.use(express.json());

app.use('/api/payments', paymentRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'payment-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 payment-service corriendo en puerto ${PORT}`);
});