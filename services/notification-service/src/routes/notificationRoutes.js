const express = require('express');
const router  = express.Router();
const {
  generateQR,
  validateQR,
  getQRByBooking
} = require('../controllers/notificationController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/qr/validate',          validateQR);
router.post('/qr/:bookingId',        verifyToken, generateQR);
router.get('/qr/:bookingId',         verifyToken, getQRByBooking);

module.exports = router;