const express = require('express');
const cors    = require('cors');
require('dotenv').config();

const dashboardRoutes = require('./routes/dashboardRoutes');

const app  = express();
const PORT = process.env.PORT || 3007;

app.use(cors());
app.use(express.json());

app.use('/api/dashboard', dashboardRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'dashboard-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 dashboard-service corriendo en puerto ${PORT}`);
});