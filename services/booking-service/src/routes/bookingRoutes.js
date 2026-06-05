const express = require('express');
const router  = express.Router();
const {
  checkAvailability,
  createBooking,
  getBookingById,
  getMyBookings,
  cancelBooking
} = require('../controllers/bookingController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/availability/:campingId', checkAvailability);
router.post('/',                       verifyToken, createBooking);
router.get('/my-bookings',             verifyToken, getMyBookings);
router.get('/:id',                     verifyToken, getBookingById);
router.put('/:id/cancel',              verifyToken, cancelBooking);

module.exports = router;