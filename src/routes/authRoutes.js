const { Router } = require('express');
const controller = require('../controllers/authController');
const validator = require('../validators/authValidator');
const userAuth = require('../middlewares/userAuth');
const authLimiter = require('../middlewares/authLimiter');

const router = Router();

router.post('/register', authLimiter, validator.validateRegister, controller.register);
router.post('/login', authLimiter, validator.validateLogin, controller.login);
router.post('/refresh', authLimiter, validator.validateRefresh, controller.refresh);
router.post('/logout', userAuth, controller.logout);

module.exports = router;
