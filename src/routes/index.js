const { Router } = require('express');
const authRoutes = require('./authRoutes');
const { validateList, validateTrips } = require('../validators/vehicleValidator');
const userAuth = require('../middlewares/userAuth');
const deviceAuth = require('../middlewares/deviceAuth');
const { validateLocation } = require('../validators/locationValidator');
const ingestController = require('../controllers/ingestController');
const vehicleController = require('../controllers/vehicleController');
const geofenceController = require('../controllers/geofenceController');
const notificationController = require('../controllers/notificationController');
const { validateGeofence } = require('../validators/geofenceValidator');
const dashboardController = require('../controllers/dashboardController');

const router = Router();

router.post('/ingest/location', deviceAuth, validateLocation, ingestController.storeLocation);
router.use('/auth', authRoutes);
router.get('/dashboard/stats', userAuth, dashboardController.stats);
router.get('/geofences', userAuth, geofenceController.list);
router.post('/geofences', userAuth, validateGeofence, geofenceController.create);
router.put('/geofences/:id', userAuth, validateGeofence, geofenceController.update);
router.delete('/geofences/:id', userAuth, geofenceController.remove);
router.get('/notifications', userAuth, notificationController.list);
router.put('/notifications/read-all', userAuth, notificationController.markAllRead);
router.put('/notifications/:id/read', userAuth, notificationController.markRead);
router.get('/vehicles', userAuth, validateList, vehicleController.list);
router.get('/vehicles/:id', userAuth, vehicleController.detail);
router.get('/vehicles/:id/trips', userAuth, validateTrips, vehicleController.trips);
router.get('/vehicles/:id/location', userAuth, vehicleController.getLocation);

module.exports = router;
