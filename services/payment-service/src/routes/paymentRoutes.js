const express = require('express');
const router  = express.Router();
const {
  getPublicKeys,
  createStripeIntent,
  confirmStripePayment,
  createMPPreference,
  confirmMPPayment
} = require('../controllers/paymentController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/keys',                    getPublicKeys);
router.post('/stripe/intent',          verifyToken, createStripeIntent);
router.post('/stripe/confirm',         verifyToken, confirmStripePayment);
router.post('/mercadopago/preference', verifyToken, createMPPreference);
router.post('/mercadopago/confirm',    verifyToken, confirmMPPayment);

module.exports = router;