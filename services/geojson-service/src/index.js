const express = require('express');
const cors    = require('cors');
require('dotenv').config();

const geoRoutes = require('./routes/geoRoutes');

const app  = express();
const PORT = process.env.PORT || 3006;

app.use(cors());
app.use(express.json());

app.use('/api/geo', geoRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'geojson-service', port: PORT });
});

app.listen(PORT, () => {
  console.log(`🚀 geojson-service corriendo en puerto ${PORT}`);
});