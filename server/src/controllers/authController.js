const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Department = require('../models/Department');
const { sendSuccess, sendError } = require('../utils/response');
const { logAudit } = require('../middleware/audit');
const { validateEmail } = require('../utils/emailValidator');
const { sendVerificationEmail } = require('../services/emailService');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'super_secret_academic_intelligence_jwt_key_2026', {
    expiresIn: '7d',
  });
};

// @desc    Login user & get JWT token
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return sendError(res, 'Please provide email and password', 400);
    }

    const cleanEmail = email.trim().toLowerCase();

    // Validate email format
    const emailValidation = await validateEmail(cleanEmail, { checkMx: false });
    if (!emailValidation.isValid) {
      return sendError(res, emailValidation.error || 'Invalid email address format', 400);
    }

    const user = await User.findOne({ email: cleanEmail }).populate('department');

    if (!user) {
      await logAudit(req, 'LOGIN_FAILED', 'USER', '', `Failed login attempt for non-existent email: ${cleanEmail}`);
      return sendError(res, 'Invalid email or password', 401);
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      await logAudit(req, 'LOGIN_FAILED', 'USER', user._id.toString(), `Incorrect password for user: ${cleanEmail}`);
      return sendError(res, 'Invalid email or password', 401);
    }

    if (!user.isActive) {
      return sendError(res, 'Account has been deactivated. Please contact the administrator.', 403);
    }

    // Check if user email is verified (only enforced if isEmailVerified is explicitly false)
    if (user.isEmailVerified === false) {
      // Generate fresh OTP and send
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      user.emailVerificationOTP = otp;
      user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      const emailResult = await sendVerificationEmail(user.email, user.name, otp);

      return res.status(403).json({
        success: false,
        requiresVerification: true,
        email: user.email,
        devOtp: emailResult.devOtp,
        message: 'Your email address is not verified yet. A 6-digit verification code has been dispatched to your email.',
      });
    }

    const token = generateToken(user._id);

    // Fetch related profile if Faculty or Student
    let facultyProfile = null;
    let studentProfile = null;

    if (user.role === 'FACULTY' || user.role === 'HOD') {
      facultyProfile = await Faculty.findOne({ user: user._id });
    } else if (user.role === 'STUDENT') {
      studentProfile = await Student.findOne({ user: user._id }).populate('section');
    }

    await logAudit({ user }, 'USER_LOGIN', 'USER', user._id.toString(), `User ${user.email} logged in successfully.`);

    return sendSuccess(
      res,
      {
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          phone: user.phone,
          avatar: user.avatar,
          isEmailVerified: user.isEmailVerified,
          facultyProfile,
          studentProfile,
        },
      },
      'Logged in successfully'
    );
  } catch (error) {
    console.error('Login error:', error);
    return sendError(res, error.message, 500);
  }
};

// @desc    Register new user with real email validation and OTP verification
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { name, email, password, role, department, phone, rollNumber, employeeId } = req.body;

    if (!name || !name.trim()) {
      return sendError(res, 'Please enter your full name', 400);
    }

    if (!email) {
      return sendError(res, 'Please provide an email address', 400);
    }

    if (!password || password.length < 6) {
      return sendError(res, 'Password must be at least 6 characters long', 400);
    }

    // Comprehensive real email format & domain validation
    const emailValidation = await validateEmail(email, { checkMx: true });
    if (!emailValidation.isValid) {
      return sendError(res, emailValidation.error || 'Please enter a valid, active email address', 400);
    }

    const cleanEmail = emailValidation.normalizedEmail;

    // Check if user already exists
    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return sendError(res, 'An account with this email address already exists. Please sign in.', 400);
    }

    // Role validation
    const allowedRoles = ['STUDENT', 'FACULTY', 'HOD', 'EXAM_CELL', 'ADMIN'];
    const assignedRole = allowedRoles.includes(role) ? role : 'STUDENT';

    // Verify department if provided
    let verifiedDept = null;
    if (department) {
      const deptDoc = await Department.findById(department);
      if (deptDoc) {
        verifiedDept = deptDoc._id;
      }
    }

    // Generate 6-digit verification OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    // Create User record in MongoDB
    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      password,
      role: assignedRole,
      department: verifiedDept,
      phone: phone ? phone.trim() : '',
      isActive: true,
      isEmailVerified: false,
      emailVerificationOTP: otp,
      emailVerificationExpires: otpExpires,
    });

    // Automatically create corresponding role profile if department is linked
    if (verifiedDept) {
      if (assignedRole === 'FACULTY' || assignedRole === 'HOD') {
        const empCode = employeeId?.trim() || `FAC-${Date.now().toString().slice(-6)}`;
        await Faculty.create({
          user: user._id,
          employeeId: empCode,
          department: verifiedDept,
          designation: assignedRole === 'HOD' ? 'Professor & HOD' : 'Assistant Professor',
        }).catch((err) => console.log('Faculty profile auto-create note:', err.message));
      } else if (assignedRole === 'STUDENT') {
        const stuRoll = rollNumber?.trim() || `STU-${Date.now().toString().slice(-6)}`;
        await Student.create({
          user: user._id,
          rollNumber: stuRoll,
          department: verifiedDept,
          semester: 1,
          batch: `${new Date().getFullYear()}-${new Date().getFullYear() + 4}`,
        }).catch((err) => console.log('Student profile auto-create note:', err.message));
      }
    }

    // Dispatch verification email
    const emailResult = await sendVerificationEmail(cleanEmail, user.name, otp);

    await logAudit(
      req,
      'USER_REGISTERED',
      'USER',
      user._id.toString(),
      `User self-registered: ${user.email} with role ${user.role}`
    );

    return sendSuccess(
      res,
      {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        requiresVerification: true,
        devOtp: emailResult.devOtp,
      },
      'Registration successful! Please enter the 6-digit verification code sent to your email to activate your account.',
      201
    );
  } catch (error) {
    console.error('Registration error:', error);
    return sendError(res, error.message, 500);
  }
};

// @desc    Verify email address using 6-digit OTP code
// @route   POST /api/auth/verify-email
// @access  Public
const verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return sendError(res, 'Email and 6-digit verification code are required', 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();

    const user = await User.findOne({ email: cleanEmail }).populate('department');

    if (!user) {
      return sendError(res, 'User with this email not found', 404);
    }

    if (user.isEmailVerified) {
      const token = generateToken(user._id);
      return sendSuccess(
        res,
        {
          token,
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            department: user.department,
            phone: user.phone,
            avatar: user.avatar,
            isEmailVerified: true,
          },
        },
        'Email is already verified. You are now logged in.'
      );
    }

    if (!user.emailVerificationOTP || user.emailVerificationOTP !== cleanOtp) {
      return sendError(res, 'Invalid verification code. Please check and try again.', 400);
    }

    if (new Date() > new Date(user.emailVerificationExpires)) {
      return sendError(res, 'Verification code has expired. Please click "Resend Code" to receive a new one.', 400);
    }

    // Mark verified
    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationOTP = null;
    user.emailVerificationExpires = null;
    await user.save();

    const token = generateToken(user._id);

    let facultyProfile = null;
    let studentProfile = null;
    if (user.role === 'FACULTY' || user.role === 'HOD') {
      facultyProfile = await Faculty.findOne({ user: user._id });
    } else if (user.role === 'STUDENT') {
      studentProfile = await Student.findOne({ user: user._id }).populate('section');
    }

    await logAudit(
      { user },
      'EMAIL_VERIFIED',
      'USER',
      user._id.toString(),
      `User ${user.email} verified email address successfully.`
    );

    return sendSuccess(
      res,
      {
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          phone: user.phone,
          avatar: user.avatar,
          isEmailVerified: true,
          facultyProfile,
          studentProfile,
        },
      },
      'Email verified successfully! Welcome to KEC Academic Intelligence Platform.'
    );
  } catch (error) {
    console.error('Email verification error:', error);
    return sendError(res, error.message, 500);
  }
};

// @desc    Resend 6-digit email verification code
// @route   POST /api/auth/resend-verification
// @access  Public
const resendVerificationCode = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return sendError(res, 'Email address is required', 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return sendError(res, 'User with this email not found', 404);
    }

    if (user.isEmailVerified) {
      return sendError(res, 'This email address is already verified. You can sign in directly.', 400);
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.emailVerificationOTP = otp;
    user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const emailResult = await sendVerificationEmail(user.email, user.name, otp);

    return sendSuccess(
      res,
      {
        email: user.email,
        devOtp: emailResult.devOtp,
      },
      'A fresh 6-digit verification code has been sent to your email.'
    );
  } catch (error) {
    console.error('Resend verification error:', error);
    return sendError(res, error.message, 500);
  }
};

// @desc    Get public departments list for registration dropdown
// @route   GET /api/auth/departments
// @access  Public
const getPublicDepartments = async (req, res) => {
  try {
    const departments = await Department.find({}, 'name code building').sort({ name: 1 });
    return sendSuccess(res, departments);
  } catch (error) {
    console.error('Fetch departments error:', error);
    return sendError(res, error.message, 500);
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password').populate('department');

    if (!user) {
      return sendError(res, 'User not found', 404);
    }

    let facultyProfile = null;
    let studentProfile = null;

    if (user.role === 'FACULTY' || user.role === 'HOD') {
      facultyProfile = await Faculty.findOne({ user: user._id });
    } else if (user.role === 'STUDENT') {
      studentProfile = await Student.findOne({ user: user._id }).populate('section');
    }

    return sendSuccess(res, {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        phone: user.phone,
        avatar: user.avatar,
        isEmailVerified: user.isEmailVerified,
        facultyProfile,
        studentProfile,
      },
    });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

module.exports = {
  login,
  register,
  verifyEmail,
  resendVerificationCode,
  getPublicDepartments,
  getMe,
};
