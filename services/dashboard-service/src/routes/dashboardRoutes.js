const express = require('express');
const router  = express.Router();
const {
  getSummary,
  getOccupancy,
  getRevenue,
  getPopularCampings,
  getBookingsByVehicle
} = require('../controllers/dashboardController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

// Todas protegidas, solo admin
router.get('/summary',          verifyToken, requireRole('admin'), getSummary);
router.get('/occupancy',        verifyToken, requireRole('admin'), getOccupancy);
router.get('/revenue',          verifyToken, requireRole('admin'), getRevenue);
router.get('/popular-campings', verifyToken, requireRole('admin'), getPopularCampings);
router.get('/bookings-vehicle', verifyToken, requireRole('admin'), getBookingsByVehicle);

module.exports = router;