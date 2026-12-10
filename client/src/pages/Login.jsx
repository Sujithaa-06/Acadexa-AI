import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchAPI } from '../services/api';
import {
  Lock,
  Mail,
  User,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Building,
  GraduationCap,
  Briefcase,
  Shield,
  KeyRound,
  RotateCw,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export const Login = () => {
  const navigate = useNavigate();
  const { login, register, verifyEmail, resendVerification } = useAuth();

  // Active view: 'signin' | 'register' | 'verify'
  const [mode, setMode] = useState('signin');

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState('STUDENT');
  const [regDepartment, setRegDepartment] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRollNumber, setRegRollNumber] = useState('');
  const [regEmployeeId, setRegEmployeeId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Email Verification state
  const [verifyEmailAddress, setVerifyEmailAddress] = useState('');
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // UI state
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);

  // Load public departments for registration
  useEffect(() => {
    const loadDepartments = async () => {
      try {
        const res = await fetchAPI('/auth/departments');
        if (res.success && Array.isArray(res.data)) {
          setDepartments(res.data);
          if (res.data.length > 0 && !regDepartment) {
            setRegDepartment(res.data[0]._id);
          }
        }
      } catch (err) {
        console.warn('Could not load departments dynamically:', err.message);
      }
    };
    loadDepartments();
  }, []);

  // Cooldown timer for resend OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Client-side email validation checker
  const isEmailFormatValid = (email) => {
    if (!email) return false;
    const trimmed = email.trim();
    return EMAIL_REGEX.test(trimmed) && trimmed.includes('.') && trimmed.split('@')[1]?.includes('.');
  };

  // Password strength calculation
  const getPasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: '', color: 'bg-slate-200' };
    let score = 0;
    if (pass.length >= 6) score += 1;
    if (pass.length >= 8) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;

    if (score <= 2) return { score, label: 'Weak', color: 'bg-rose-500' };
    if (score <= 3) return { score, label: 'Moderate', color: 'bg-amber-500' };
    return { score, label: 'Strong', color: 'bg-emerald-500' };
  };

  // Handle Login submission
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!isEmailFormatValid(loginEmail)) {
      setError('Please provide a valid email address (e.g., yourname@domain.com)');
      return;
    }

    setLoading(true);
    try {
      await login(loginEmail.trim(), loginPassword);
      navigate('/dashboard');
    } catch (err) {
      // If server responded that email verification is required
      if (err.data?.requiresVerification) {
        setVerifyEmailAddress(err.data.email || loginEmail.trim());
        if (err.data.devOtp) setDevOtpPreview(err.data.devOtp);
        setSuccessMessage('Please verify your email address. A 6-digit code has been dispatched.');
        setMode('verify');
        setResendCooldown(60);
      } else {
        setError(err.message || 'Login failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Register submission
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!regName.trim()) {
      setError('Please enter your full name');
      return;
    }

    if (!isEmailFormatValid(regEmail)) {
      setError('Please provide a real, valid email address with a valid domain (e.g., student@kec.ac.in or name@gmail.com)');
      return;
    }

    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match. Please verify both fields.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role: regRole,
        department: regDepartment || null,
        phone: regPhone.trim(),
        rollNumber: regRole === 'STUDENT' ? regRollNumber.trim() : undefined,
        employeeId: regRole === 'FACULTY' || regRole === 'HOD' ? regEmployeeId.trim() : undefined,
      };

      const res = await register(payload);
      if (res.success) {
        setVerifyEmailAddress(res.data.email);
        if (res.data.devOtp) {
          setDevOtpPreview(res.data.devOtp);
        }
        setSuccessMessage(res.message || 'Registration successful! Enter the 6-digit verification code sent to your email.');
        setMode('verify');
        setResendCooldown(60);
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP code digit input
  const handleOtpChange = (index, value) => {
    if (value.length > 1) {
      // Handle paste of whole 6-digit code
      const pasted = value.replace(/[^0-9]/g, '').slice(0, 6).split('');
      const newOtp = [...otpCode];
      pasted.forEach((char, i) => {
        if (index + i < 6) newOtp[index + i] = char;
      });
      setOtpCode(newOtp);
      const nextFocus = Math.min(index + pasted.length, 5);
      document.getElementById(`otp-input-${nextFocus}`)?.focus();
      return;
    }

    const cleanChar = value.replace(/[^0-9]/g, '');
    const newOtp = [...otpCode];
    newOtp[index] = cleanChar;
    setOtpCode(newOtp);

    // Auto-focus next input
    if (cleanChar && index < 5) {
      document.getElementById(`otp-input-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpCode[index] && index > 0) {
      document.getElementById(`otp-input-${index - 1}`)?.focus();
    }
  };

  // Handle OTP verification submit
  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const fullOtp = otpCode.join('');
    if (fullOtp.length !== 6) {
      setError('Please enter all 6 digits of the verification code.');
      return;
    }

    setLoading(true);
    try {
      await verifyEmail(verifyEmailAddress, fullOtp);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the code.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Resend Verification Code
  const handleResendCode = async () => {
    if (resendCooldown > 0 || !verifyEmailAddress) return;
    setError('');
    setLoading(true);
    try {
      const res = await resendVerification(verifyEmailAddress);
      if (res.data?.devOtp) {
        setDevOtpPreview(res.data.devOtp);
      }
      setSuccessMessage('A fresh verification code has been dispatched to your email.');
      setResendCooldown(60);
    } catch (err) {
      setError(err.message || 'Could not resend code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Quick fill helper for existing evaluation accounts
  const handleFillCredentials = (email, pass) => {
    setLoginEmail(email);
    setLoginPassword(pass);
    setError('');
    setSuccessMessage('Credentials loaded into form. Click "Sign In" to authenticate.');
  };

  const demoAccounts = [
    { label: 'Admin', email: 'admin@university.edu', pass: 'Admin@123', role: 'ADMIN' },
    { label: 'HOD CSE', email: 'hod.cse@university.edu', pass: 'Hod@123', role: 'HOD' },
    { label: 'Faculty', email: 'ravi@university.edu', pass: 'Faculty@123', role: 'FACULTY' },
    { label: 'Student', email: 'student1@university.edu', pass: 'Student@123', role: 'STUDENT' },
    { label: 'Exam Cell', email: 'examcell@university.edu', pass: 'Exam@123', role: 'EXAM_CELL' },
  ];

  const roleOptions = [
    { id: 'STUDENT', label: 'Student', icon: GraduationCap, desc: 'Class attendance & schedule' },
    { id: 'FACULTY', label: 'Faculty', icon: Briefcase, desc: 'Teaching & leave applications' },
    { id: 'HOD', label: 'HOD', icon: Building, desc: 'Department scheduling & approval' },
    { id: 'EXAM_CELL', label: 'Exam Cell', icon: Shield, desc: 'Examination coordination' },
    { id: 'ADMIN', label: 'Admin', icon: KeyRound, desc: 'Full institutional control' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4 md:p-6 relative overflow-hidden font-sans">
      {/* Background Soft Glow Accents */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-indigo-500/10 via-purple-500/10 to-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-3xl p-6 md:p-8 shadow-2xl z-10">
        {/* Header Branding */}
        <div className="text-center mb-6">
          <img src="/kec-logo.png" alt="KEC Logo" className="h-14 w-auto mx-auto mb-2 object-contain" />
          <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Kongu Engineering College</h1>
          <p className="text-xs text-[#4F46E5] font-bold uppercase tracking-wider mt-0.5">
            Academic Operations & Intelligence Portal
          </p>
        </div>

        {/* Global Notifications */}
        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-start gap-2.5 animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed font-medium">{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-start gap-2.5 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="leading-relaxed font-medium">{successMessage}</span>
          </div>
        )}

        {/* Mode Navigation Tabs (Sign In / Register) */}
        {mode !== 'verify' && (
          <div className="grid grid-cols-2 p-1 mb-6 bg-slate-100 rounded-2xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setSuccessMessage('');
              }}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                mode === 'signin'
                  ? 'bg-white text-[#0F172A] shadow-sm font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setSuccessMessage('');
              }}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                mode === 'register'
                  ? 'bg-white text-[#0F172A] shadow-sm font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> Register Account
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 1: SIGN IN                                          */}
        {/* ========================================================= */}
        {mode === 'signin' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-[#0F172A]">Real Email Address</label>
                {loginEmail && (
                  <span
                    className={`text-[10px] font-semibold flex items-center gap-1 ${
                      isEmailFormatValid(loginEmail) ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {isEmailFormatValid(loginEmail) ? '✓ Valid format' : 'Incomplete format'}
                  </span>
                )}
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="yourname@domain.com"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-10 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-3 rounded-xl transition shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" /> Verifying Credentials...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {/* Collapsible Test / Pre-seeded Accounts Reference */}
            <div className="mt-6 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDemoAccounts(!showDemoAccounts)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 hover:text-indigo-600 py-1 transition"
              >
                <span>Pre-seeded Evaluation Accounts Reference</span>
                {showDemoAccounts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showDemoAccounts && (
                <div className="mt-3 p-3 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2 text-xs animate-fadeIn">
                  <p className="text-[11px] text-slate-500">
                    Click any account below to autofill the form with registered test credentials:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {demoAccounts.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => handleFillCredentials(acc.email, acc.pass)}
                        className="text-left p-2.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/50 transition group"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-900 group-hover:text-indigo-700">{acc.label}</span>
                          <span className="text-[9px] px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-mono">
                            {acc.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">{acc.email}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </form>
        )}

        {/* ========================================================= */}
        {/* VIEW 2: REGISTER ACCOUNT                                  */}
        {/* ========================================================= */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Dr. Priya Raman or Karthik Raja"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
              </div>
            </div>

            {/* Real Email with Live Validation */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-[#0F172A]">Real Email Address</label>
                {regEmail && (
                  <span
                    className={`text-[10px] font-bold flex items-center gap-1 ${
                      isEmailFormatValid(regEmail) ? 'text-emerald-600' : 'text-rose-500'
                    }`}
                  >
                    {isEmailFormatValid(regEmail) ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Valid Email Format
                      </>
                    ) : (
                      'Requires valid domain (e.g. @kec.ac.in, @gmail.com)'
                    )}
                  </span>
                )}
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@kec.ac.in or name@gmail.com"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                A 6-digit verification code will be sent to this email to validate and activate your account.
              </p>
            </div>

            {/* Role Selection */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Select Role</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {roleOptions.map((r) => {
                  const Icon = r.icon;
                  const isSelected = regRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRegRole(r.id)}
                      className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-700'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-indigo-600' : 'text-slate-500'}`} />
                      <div>
                        <div className="text-xs font-bold leading-tight">{r.label}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Department Dropdown */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Academic Department</label>
              <div className="relative">
                <Building className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <select
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-8 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition appearance-none"
                >
                  <option value="">Select Department (Optional / General)</option>
                  {departments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            {/* Conditional Identifier Fields */}
            {regRole === 'STUDENT' && (
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Roll Number</label>
                <input
                  type="text"
                  value={regRollNumber}
                  onChange={(e) => setRegRollNumber(e.target.value)}
                  placeholder="e.g. 23CSR001 (or auto-assigned if empty)"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
              </div>
            )}

            {(regRole === 'FACULTY' || regRole === 'HOD') && (
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Employee ID</label>
                <input
                  type="text"
                  value={regEmployeeId}
                  onChange={(e) => setRegEmployeeId(e.target.value)}
                  placeholder="e.g. FAC-CSE-101 (or auto-assigned if empty)"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
              </div>
            )}

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Mobile Phone (Optional)</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                />
              </div>
            </div>

            {/* Password & Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-10 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#4F46E5] focus:bg-white transition"
                  />
                </div>
              </div>
            </div>

            {/* Password Strength Indicator */}
            {regPassword && (
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-500">Password Strength:</span>
                  <span className="font-bold text-slate-700">{getPasswordStrength(regPassword).label}</span>
                </div>
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${getPasswordStrength(regPassword).color} transition-all duration-300`}
                    style={{ width: `${(getPasswordStrength(regPassword).score / 5) * 100}%` }}
                  ></div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-3 rounded-xl transition shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" /> Creating Account & Sending Code...
                </>
              ) : (
                <>
                  Register & Verify Email <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ========================================================= */}
        {/* VIEW 3: OTP EMAIL VERIFICATION                            */}
        {/* ========================================================= */}
        {mode === 'verify' && (
          <form onSubmit={handleVerifySubmit} className="space-y-5 animate-fadeIn">
            <div className="text-center">
              <div className="w-12 h-12 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-center mx-auto mb-3 text-indigo-600">
                <Mail className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Verify Your Email Address</h2>
              <p className="text-xs text-slate-500 mt-1">
                We sent a 6-digit confirmation code to:
                <br />
                <span className="font-bold text-slate-800 font-mono text-sm">{verifyEmailAddress}</span>
              </p>
            </div>

            {/* Development OTP preview toast / helper */}
            {devOtpPreview && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold">Verification Code Preview: </span>
                  <span className="font-mono font-extrabold text-sm text-indigo-700 tracking-wider">
                    {devOtpPreview}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const digits = devOtpPreview.split('');
                    setOtpCode(digits);
                  }}
                  className="px-2.5 py-1 bg-amber-200/60 hover:bg-amber-200 text-amber-900 font-bold rounded-lg text-[10px] transition"
                >
                  Auto-Fill
                </button>
              </div>
            )}

            {/* 6 Digit OTP Inputs */}
            <div>
              <label className="block text-center text-xs font-bold text-slate-700 mb-2">
                Enter 6-Digit Verification Code
              </label>
              <div className="flex justify-center gap-2">
                {otpCode.map((digit, idx) => (
                  <input
                    key={idx}
                    id={`otp-input-${idx}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className="w-11 h-13 text-center text-xl font-bold font-mono bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-indigo-600 focus:bg-white focus:outline-none transition shadow-sm"
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.join('').length !== 6}
              className="w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-3 rounded-xl transition shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" /> Verifying Code...
                </>
              ) : (
                <>
                  Verify Email & Sign In <CheckCircle2 className="w-4 h-4" />
                </>
              )}
            </button>

            {/* Resend and Switch Options */}
            <div className="flex items-center justify-between text-xs pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setSuccessMessage('');
                }}
                className="text-slate-500 hover:text-slate-800 font-medium transition"
              >
                ← Back to Sign In
              </button>

              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleResendCode}
                className="text-indigo-600 hover:text-indigo-800 font-bold transition disabled:text-slate-400"
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Verification Code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
