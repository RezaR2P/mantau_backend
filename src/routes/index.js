const { Router } = require('express');
const authRoutes = require('./authRoutes');
const { validateList, validateTrips } = require('../validators/vehicleValidator');
const userAuth = require('../middlewares/userAuth');
const deviceAuth = require('../middlewares/deviceAuth');
const { validateLocation } = require('../validators/locationValidator');
const ingestController = require('../controllers/ingestController');
const vehicleController = require('../controllers/vehicleController');
const dashboardController = require('../controllers/dashboardController');

const router = Router();

router.post('/ingest/location', deviceAuth, validateLocation, ingestController.storeLocation);
router.use('/auth', authRoutes);
router.get('/dashboard/stats', userAuth, dashboardController.stats);
router.get('/vehicles', userAuth, validateList, vehicleController.list);
router.get('/vehicles/:id', userAuth, vehicleController.detail);
router.get('/vehicles/:id/trips', userAuth, validateTrips, vehicleController.trips);
router.get('/vehicles/:id/location', userAuth, vehicleController.getLocation);

module.exports = router;
