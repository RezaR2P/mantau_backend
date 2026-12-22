const { Router } = require('express');
const authRoutes = require('./authRoutes');
const { validateList, validateTrips, validateCreate } = require('../validators/vehicleValidator');
const userAuth = require('../middlewares/userAuth');
const deviceAuth = require('../middlewares/deviceAuth');
const { validateLocation, validateLocations } = require('../validators/locationValidator');
const ingestController = require('../controllers/ingestController');
const vehicleController = require('../controllers/vehicleController');
const geofenceController = require('../controllers/geofenceController');
const notificationController = require('../controllers/notificationController');
const { validateGeofence } = require('../validators/geofenceValidator');
const deviceController = require('../controllers/deviceController');
const deviceValidator = require('../validators/deviceValidator');
const claimLimiter = require('../middlewares/claimLimiter');
const ingestLimiter = require('../middlewares/ingestLimiter');
const dashboardController = require('../controllers/dashboardController');
const streamController = require('../controllers/streamController');

const healthController = require('../controllers/healthController');

const router = Router();

router.get('/health', healthController.check);

router.post('/ingest/location', deviceAuth, ingestLimiter, validateLocation, ingestController.storeLocation);
router.post('/ingest/locations', deviceAuth, ingestLimiter, validateLocations, ingestController.storeLocations);
router.use('/auth', authRoutes);
router.get('/stream', userAuth, streamController.stream);
router.get('/dashboard/stats', userAuth, dashboardController.stats);
router.get('/geofences', userAuth, geofenceController.list);
router.post('/geofences', userAuth, validateGeofence, geofenceController.create);
router.put('/geofences/:id', userAuth, validateGeofence, geofenceController.update);
router.delete('/geofences/:id', userAuth, geofenceController.remove);
router.get('/notifications', userAuth, notificationController.list);
router.put('/notifications/read-all', userAuth, notificationController.markAllRead);
router.put('/notifications/:id/read', userAuth, notificationController.markRead);
router.get('/devices', userAuth, deviceController.list);
// Dibatasi karena kunci perangkat bisa ditebak lewat permintaan berulang
router.post('/devices', userAuth, claimLimiter, deviceValidator.validateCreate, deviceController.create);
router.put('/devices/:id', userAuth, deviceValidator.validateUpdate, deviceController.update);
router.post('/vehicles', userAuth, validateCreate, vehicleController.create);
router.get('/vehicles', userAuth, validateList, vehicleController.list);
router.get('/vehicles/:id', userAuth, vehicleController.detail);
router.get('/vehicles/:id/trips', userAuth, validateTrips, vehicleController.trips);
router.get('/vehicles/:id/location', userAuth, vehicleController.getLocation);

module.exports = router;
