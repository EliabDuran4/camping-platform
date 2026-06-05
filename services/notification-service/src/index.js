require('dotenv').config();
const express = require('express');
const cors    = require('cors');

// Agrega esta línea temporal
console.log('JWT_SECRET cargado:', process.env.JWT_SECRET);

const notificationRoutes = require('./routes/notificationRoutes');

const app  = express();
const PORT = process.env.PORT || 3005;

app.use(cors());
app.use(express.json());

app.use('/api/notifications', notificationRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 notification-service corriendo en puerto ${PORT}`);
});