const express = require('express');
const router  = express.Router();
const {
  getGeoZonesByCamping,
  getZonesStatus,
  uploadGeoZone,
  updateZoneStatus,
  getStatesGeoJSON,
  getCampingsByStateGeo
} = require('../controllers/geoController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.get('/states',                     getStatesGeoJSON);
router.get('/states/:stateId/campings',   getCampingsByStateGeo);
router.get('/camping/:campingId',         getGeoZonesByCamping);
router.get('/zones/status/:campingId',    getZonesStatus);
router.post('/upload', verifyToken, requireRole('admin', 'operador'), uploadGeoZone);
router.put('/zones/:geoZoneId/status', verifyToken, requireRole('admin', 'operador'), updateZoneStatus);

module.exports = router;