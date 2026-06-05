require('dotenv').config(); // ← debe ser la primera línea
const express = require('express');
const cors    = require('cors');

const bookingRoutes = require('./routes/bookingRoutes');

const app  = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

app.use('/api/bookings', bookingRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'booking-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 booking-service corriendo en puerto ${PORT}`);
});