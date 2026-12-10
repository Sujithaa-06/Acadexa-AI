const express = require('express');
const router = express.Router();
const {
  login,
  register,
  verifyEmail,
  resendVerificationCode,
  getPublicDepartments,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// Public Authentication & Registration Routes
router.post('/login', login);
router.post('/register', register);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerificationCode);
router.get('/departments', getPublicDepartments);

// Authenticated User Routes
router.get('/me', protect, getMe);

module.exports = router;
