const express = require('express');
const router  = express.Router();
const {
  getAllCampings,
  getCampingById,
  getCampingsByState,
  getAllStates,
  createCamping,
  updateCamping,
  deleteCamping
} = require('../controllers/campingController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

// ── Públicas ─────────────────────────────────────────────
router.get('/states',             getAllStates);
router.get('/',                   getAllCampings);
router.get('/state/:stateId',     getCampingsByState);
router.get('/:id',                getCampingById);

// ── Protegidas ───────────────────────────────────────────
router.post('/',      verifyToken, requireRole('admin', 'operador'), createCamping);
router.put('/:id',    verifyToken, requireRole('admin', 'operador'), updateCamping);
router.delete('/:id', verifyToken, requireRole('admin'),             deleteCamping);

module.exports = router;