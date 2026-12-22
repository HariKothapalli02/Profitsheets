import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Clock,
  KeyRound
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function formatCountdown(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_10_RE = /^\d{10}$/;
const OTP_6_RE = /^\d{6}$/;

function sanitizeIdentifierInput(raw) {
  const val = String(raw || '');
  // If user is typing a numeric mobile number, strictly cap at 10 digits
  if (/^\d+$/.test(val.trim())) {
    return val.replace(/\D/g, '').slice(0, 10);
  }
  return val;
}

function validateIdentifier(val) {
  const trimmed = String(val || '').trim();
  if (!trimmed) return 'Please enter your email or 10-digit mobile number.';
  if (/^\d+$/.test(trimmed)) {
    if (!MOBILE_10_RE.test(trimmed)) return 'Mobile number must be exactly 10 digits.';
    return '';
  }
  if (!EMAIL_RE.test(trimmed)) return 'Please enter a valid email address or 10-digit mobile number.';
  return '';
}

function validatePasswordRule(pw) {
  const s = String(pw || '');
  if (!s) return 'Password is required.';
  if (s.length < 8 || !/[A-Za-z]/.test(s) || !/\d/.test(s)) {
    return 'Min 8 characters with at least 1 letter and 1 number.';
  }
  return '';
}

export default function AuthSwitch({ initialMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    login,
    requestSignupOtp,
    verifySignupOtp,
    requestForgotPasswordOtp,
    resetForgotPassword,
    sessionExpired,
    user
  } = useAuth();

  const [isSignUp, setIsSignUp] = useState(
    initialMode ? initialMode === 'signup' : location.pathname === '/signup'
  );

  // Sign In state (supports email or mobile)
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Forgot Password state (displayed on Sign-In side)
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'verify'
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotOtpPreview, setForgotOtpPreview] = useState('');
  const [forgotSentTo, setForgotSentTo] = useState(null);
  const [forgotExpiresAt, setForgotExpiresAt] = useState(0);
  const [forgotSecondsLeft, setForgotSecondsLeft] = useState(0);
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  // Sign Up state (with Mobile + Email 5-min OTP)
  const [signupStep, setSignupStep] = useState('details'); // 'details' | 'otp'
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupMobile, setSignupMobile] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupEmailOtp, setSignupEmailOtp] = useState('');
  const [signupMobileOtp, setSignupMobileOtp] = useState('');
  const [signupOtpPreview, setSignupOtpPreview] = useState(null);
  const [signupSentTo, setSignupSentTo] = useState(null);
  const [signupExpiresAt, setSignupExpiresAt] = useState(0);
  const [signupSecondsLeft, setSignupSecondsLeft] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const clearFieldError = (key) => {
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev));
  };

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/';

  useEffect(() => {
    setIsSignUp(location.pathname === '/signup');
    setIsForgotMode(false);
    setError('');
    setNotice('');
  }, [location.pathname]);

  useEffect(() => {
    if (sessionExpired && !notice) {
      setNotice('Your session has expired. Please sign in again.');
    }
  }, [sessionExpired, notice]);

  // Live 1-second countdown for Sign-Up OTP (5 minutes)
  useEffect(() => {
    if (!signupExpiresAt) {
      setSignupSecondsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((signupExpiresAt - Date.now()) / 1000));
      setSignupSecondsLeft(left);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [signupExpiresAt]);

  // Live 1-second countdown for Forgot-Password OTP (5 minutes)
  useEffect(() => {
    if (!forgotExpiresAt) {
      setForgotSecondsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((forgotExpiresAt - Date.now()) / 1000));
      setForgotSecondsLeft(left);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [forgotExpiresAt]);

  useEffect(() => {
    if (user) {
      navigate(redirectTarget, { replace: true });
    }
  }, [user, redirectTarget, navigate]);

  if (user) {
    return null;
  }

  const switchMode = (nextSignUp) => {
    setError('');
    setNotice('');
    setFieldErrors({});
    setIsForgotMode(false);
    setSignupStep('details');
    setIsSignUp(nextSignUp);
    const targetPath = nextSignUp ? '/signup' : '/login';
    const qs = location.search || '';
    navigate(`${targetPath}${qs}`, { replace: true });
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const errs = {};
    const idErr = validateIdentifier(loginIdentifier);
    if (idErr) errs.loginIdentifier = idErr;
    if (!loginPassword) errs.loginPassword = 'Password is required.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await login(loginIdentifier.trim(), loginPassword);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSignupOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    const errs = {};
    const cleanName = signupName.trim();
    const cleanEmail = signupEmail.trim();
    const cleanMobile = signupMobile.replace(/\D/g, '');
    if (cleanName.length < 2) errs.signupName = 'Please enter your full name (min 2 characters).';
    if (!EMAIL_RE.test(cleanEmail)) errs.signupEmail = 'Please enter a valid email address.';
    if (!MOBILE_10_RE.test(cleanMobile)) errs.signupMobile = 'Mobile number must be exactly 10 digits.';
    const pwErr = validatePasswordRule(signupPassword);
    if (pwErr) errs.signupPassword = pwErr;
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await requestSignupOtp({
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        password: signupPassword
      });
      setSignupOtpPreview(res.otpPreview || null);
      setSignupSentTo(res.sentTo || null);
      setSignupExpiresAt(res.expiresAt || Date.now() + 5 * 60 * 1000);
      setSignupEmailOtp('');
      setSignupMobileOtp('');
      setSignupStep('otp');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send verification OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignupOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (signupSecondsLeft <= 0) {
      setError('OTPs have expired. Please request new OTPs.');
      return;
    }
    const errs = {};
    if (!OTP_6_RE.test(signupEmailOtp)) errs.signupEmailOtp = 'Enter the 6-digit Email OTP.';
    if (!OTP_6_RE.test(signupMobileOtp)) errs.signupMobileOtp = 'Enter the 6-digit Mobile OTP.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await verifySignupOtp({
        email: signupEmail.trim(),
        emailOtp: signupEmailOtp,
        mobileOtp: signupMobileOtp
      });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid OTPs. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestForgotOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    const idErr = validateIdentifier(forgotIdentifier);
    if (idErr) {
      setFieldErrors({ forgotIdentifier: idErr });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await requestForgotPasswordOtp(forgotIdentifier.trim());
      setForgotOtpPreview(res.otpPreview || '');
      setForgotSentTo(res.sentTo || null);
      setForgotExpiresAt(res.expiresAt || Date.now() + 5 * 60 * 1000);
      setForgotOtp('');
      setForgotStep('verify');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not find an account with that email or mobile.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (forgotSecondsLeft <= 0) {
      setError('OTP has expired. Please request a new OTP.');
      return;
    }
    const errs = {};
    if (!OTP_6_RE.test(forgotOtp)) errs.forgotOtp = 'Enter the 6-digit OTP.';
    const pwErr = validatePasswordRule(forgotNewPassword);
    if (pwErr) errs.forgotNewPassword = pwErr;
    if (forgotNewPassword !== forgotConfirmPassword) {
      errs.forgotConfirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await resetForgotPassword({
        identifier: forgotIdentifier.trim(),
        otp: forgotOtp,
        newPassword: forgotNewPassword
      });
      setIsForgotMode(false);
      setForgotStep('request');
      setForgotOtpPreview('');
      setForgotOtp('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setLoginIdentifier(forgotIdentifier.trim());
      setLoginPassword('');
      setNotice(res.message || 'Password updated! Sign in with your new password.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-switch">
      <style>{`
        .auth-switch,
        .auth-switch * {
          box-sizing: border-box;
        }

        .auth-switch {
          width: 100vw;
          height: 100vh;
          min-height: 100dvh;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 0;
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100dvh;
          overflow: hidden;
          overscroll-behavior: none;
        }

        .auth-switch .auth-container {
          position: relative;
          width: 100%;
          max-width: none;
          height: 100dvh;
          min-height: 0;
          max-height: 100dvh;
          background: #ffffff;
          border-radius: 0;
          border: none;
          overflow: hidden;
          overscroll-behavior: none;
        }

        .auth-switch .forms-container {
          position: absolute;
          width: 100%;
          height: 100%;
          top: 0;
          left: 0;
        }

        .auth-switch .signin-signup {
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          left: 75%;
          width: 50%;
          transition: 0.55s 0.18s cubic-bezier(0.22, 1, 0.36, 1);
          display: grid;
          grid-template-columns: 1fr;
          z-index: 5;
        }

        .auth-switch form {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          padding: 0 3.2rem;
          transition: all 0.2s 0.2s;
          overflow: hidden;
          grid-column: 1 / 2;
          grid-row: 1 / 2;
        }

        .auth-switch form.sign-up-form {
          opacity: 0;
          z-index: 1;
          pointer-events: none;
        }

        .auth-switch form.sign-in-form {
          z-index: 2;
          pointer-events: all;
        }

        .auth-switch .title {
          font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
          font-size: 2.15rem;
          color: #171717;
          margin-bottom: 8px;
          font-weight: 600;
          letter-spacing: -0.02em;
        }

        .auth-switch .subtitle {
          font-size: 0.95rem;
          color: #737373;
          margin-bottom: 22px;
          text-align: center;
        }

        .auth-switch .input-field {
          max-width: 420px;
          width: 100%;
          background-color: #f4f4f5;
          border: 1px solid rgba(23, 23, 23, 0.08);
          margin: 9px 0;
          height: 54px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          padding: 0 16px;
          gap: 12px;
          position: relative;
          transition: 0.25s;
        }

        .auth-switch .input-field:focus-within {
          background-color: #ffffff;
          border-color: #009973;
          box-shadow: 0 0 0 4px rgba(0, 153, 115, 0.12);
        }

        .auth-switch .input-field input {
          background: none;
          outline: none;
          border: none;
          line-height: 1.2;
          font-weight: 500;
          font-size: 0.95rem;
          color: #171717;
          width: 100%;
        }

        .auth-switch .input-field input::placeholder {
          color: #a3a3a3;
          font-weight: 400;
        }

        .auth-switch .auth-btn {
          max-width: 420px;
          width: 100%;
          background-color: #009973;
          border: none;
          outline: none;
          height: 50px;
          border-radius: 14px;
          color: #ffffff;
          font-weight: 600;
          margin: 14px 0 6px;
          cursor: pointer;
          transition: background-color 0.25s, transform 0.2s;
          font-size: 0.95rem;
        }

        .auth-switch .auth-btn:hover:not(:disabled) {
          background-color: #007f5f;
        }

        .auth-switch .auth-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .auth-switch .panels-container {
          position: absolute;
          height: 100%;
          width: 100%;
          top: 0;
          left: 0;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          pointer-events: none;
        }

        .auth-switch .panel {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          z-index: 6;
        }

        .auth-switch .left-panel {
          pointer-events: all;
          padding: 3rem 18% 3rem 10%;
        }

        .auth-switch .right-panel {
          pointer-events: none;
          padding: 3rem 10% 3rem 18%;
        }

        .auth-switch .panel .content {
          max-width: 360px;
          color: #ffffff;
          transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
          transition-delay: 0.12s;
        }

        .auth-switch .panel h3 {
          font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
          font-weight: 600;
          line-height: 1.2;
          font-size: 1.75rem;
          margin-bottom: 10px;
          color: #ffffff;
        }

        .auth-switch .panel p {
          font-size: 0.95rem;
          line-height: 1.55;
          color: rgba(226, 232, 240, 0.9);
          padding: 0.4rem 0 1.1rem;
        }

        .auth-switch .btn-transparent {
          margin: 0;
          background: transparent;
          border: 1.5px solid rgba(255, 255, 255, 0.85);
          border-radius: 12px;
          color: #ffffff;
          padding: 0 24px;
          height: 44px;
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          transition: background-color 0.25s, transform 0.2s;
        }

        .auth-switch .btn-transparent:hover {
          background: rgba(255, 255, 255, 0.12);
        }

        .auth-switch .right-panel .content {
          transform: translateX(800px);
        }

        .auth-switch .auth-container.sign-up-mode:before {
          transform: translate(100%, -50%);
          right: 52%;
        }

        .auth-switch .auth-container.sign-up-mode .left-panel .content {
          transform: translateX(-800px);
        }

        .auth-switch .auth-container.sign-up-mode .signin-signup {
          left: 25%;
        }

        .auth-switch .auth-container.sign-up-mode form.sign-up-form {
          opacity: 1;
          z-index: 2;
          pointer-events: all;
        }

        .auth-switch .auth-container.sign-up-mode form.sign-in-form {
          opacity: 0;
          z-index: 1;
          pointer-events: none;
        }

        .auth-switch .auth-container.sign-up-mode .right-panel .content {
          transform: translateX(0%);
        }

        .auth-switch .auth-container.sign-up-mode .left-panel {
          pointer-events: none;
        }

        .auth-switch .auth-container.sign-up-mode .right-panel {
          pointer-events: all;
        }

        .auth-switch .auth-container:before {
          content: "";
          position: absolute;
          height: 150vmax;
          width: 150vmax;
          top: 5%;
          right: 48%;
          transform: translateY(-50%);
          background: linear-gradient(135deg, #0c324e 0%, #14466b 60%, #009973 100%);
          transition: 0.75s cubic-bezier(0.22, 1, 0.36, 1);
          border-radius: 50%;
          z-index: 6;
        }

        @media (max-width: 870px) {
          .auth-switch .auth-container {
            min-height: 100dvh;
            height: 100dvh;
          }
          .auth-switch .signin-signup {
            width: 100%;
            top: 59%;
            transform: translate(-50%, -50%);
            transition: 0.55s 0.18s cubic-bezier(0.22, 1, 0.36, 1);
          }
          .auth-switch .signin-signup,
          .auth-switch .auth-container.sign-up-mode .signin-signup {
            left: 50%;
          }
          .auth-switch .panels-container {
            grid-template-columns: 1fr;
            grid-template-rows: 35% 33% 32%;
          }
          .auth-switch .panel {
            flex-direction: column;
            justify-content: center;
            align-items: center;
            text-align: center;
            padding: 1rem 6%;
            grid-column: 1 / 2;
          }
          .auth-switch .right-panel {
            grid-row: 3 / 4;
            justify-content: flex-start;
            padding-top: 2.25rem;
          }
          .auth-switch .left-panel {
            grid-row: 1 / 2;
            justify-content: flex-end;
            padding-bottom: 2.25rem;
          }
          .auth-switch .panel .content {
            max-width: 340px;
            transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
            transition-delay: 0.12s;
          }
          .auth-switch .panel .mb-7 {
            margin-bottom: 0.65rem;
          }
          .auth-switch .panel .font-display {
            font-size: 1.5rem;
          }
          .auth-switch .panel h3 {
            font-size: 1.15rem;
            margin-bottom: 4px;
          }
          .auth-switch .panel p {
            font-size: 0.78rem;
            padding: 0.15rem 0 0.5rem;
          }
          .auth-switch .btn-transparent {
            height: 36px;
            padding: 0 18px;
            font-size: 0.8rem;
          }
          .auth-switch .auth-container:before {
            width: 1500px;
            height: 1500px;
            transform: translateX(-50%);
            left: 50%;
            bottom: 63%;
            right: initial;
            top: initial;
            transition: 0.8s cubic-bezier(0.22, 1, 0.36, 1);
          }
          .auth-switch .auth-container.sign-up-mode:before {
            transform: translate(-50%, 100%);
            bottom: 30%;
            right: initial;
          }
          .auth-switch .auth-container.sign-up-mode .left-panel .content {
            transform: translateY(-300px);
          }
          .auth-switch .auth-container.sign-up-mode .right-panel .content {
            transform: translateY(0px);
          }
          .auth-switch .right-panel .content {
            transform: translateY(300px);
          }
          .auth-switch .auth-container.sign-up-mode .signin-signup {
            top: 38%;
            transform: translate(-50%, -50%);
          }
        }

        @media (max-width: 570px) {
          .auth-switch form {
            padding: 0 1.25rem;
          }
          .auth-switch .panel .content {
            padding: 0.25rem;
          }
          .auth-switch .panel p {
            display: none;
          }
          .auth-switch .title {
            font-size: 1.45rem;
            margin-bottom: 4px;
          }
          .auth-switch .subtitle {
            font-size: 0.8rem;
            margin-bottom: 12px;
          }
          .auth-switch .input-field {
            height: 46px;
            margin: 6px 0;
          }
          .auth-switch .auth-btn {
            height: 44px;
            margin-top: 10px;
          }
        }
      `}</style>

      <div className={isSignUp ? 'auth-container sign-up-mode' : 'auth-container'}>
        <Link
          to="/"
          className="fixed top-4 left-4 z-50 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-white text-neutral-900 border border-black/10 shadow-sm text-xs font-semibold transition-all"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </Link>

        <div className="forms-container">
          <div className="signin-signup">
            {/* SIGN IN / FORGOT PASSWORD FORM */}
            {!isForgotMode ? (
              <form className="sign-in-form" noValidate onSubmit={handleLoginSubmit}>
                <h2 className="title">Sign in</h2>
                <p className="subtitle">Access your watchlist, holdings &amp; paper trading</p>

                {notice && !isSignUp && (
                  <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>{notice}</span>
                  </div>
                )}

                {error && !isSignUp && (
                  <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{error}</span>
                  </div>
                )}

                <div className={`input-field ${fieldErrors.loginIdentifier ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                  <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => {
                      setLoginIdentifier(sanitizeIdentifierInput(e.target.value));
                      clearFieldError('loginIdentifier');
                    }}
                    placeholder="Email or 10-digit mobile number"
                  />
                </div>
                {fieldErrors.loginIdentifier && (
                  <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                    {fieldErrors.loginIdentifier}
                  </p>
                )}

                <div className={`input-field ${fieldErrors.loginPassword ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                  <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      clearFieldError('loginPassword');
                    }}
                    placeholder="Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="text-neutral-400 hover:text-neutral-700 shrink-0 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.loginPassword && (
                  <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                    {fieldErrors.loginPassword}
                  </p>
                )}

                <div className="w-full max-w-[380px] flex justify-end mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setForgotIdentifier(loginIdentifier);
                      setForgotStep('request');
                      setForgotOtpPreview('');
                      setIsForgotMode(true);
                    }}
                    className="text-xs font-semibold text-[#009973] hover:text-[#007a5c] cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button type="submit" disabled={loading} className="auth-btn">
                  {loading && !isSignUp ? 'Signing in...' : 'Login'}
                </button>
              </form>
            ) : (
              <form
                className="sign-in-form"
                noValidate
                onSubmit={forgotStep === 'request' ? handleRequestForgotOtp : handleResetForgotPassword}
              >
                <h2 className="title">Reset Password</h2>
                <p className="subtitle">
                  {forgotStep === 'request'
                    ? 'Enter your email or mobile to receive a 5-min OTP'
                    : 'Enter the 6-digit OTP & your new password'}
                </p>

                {error && !isSignUp && (
                  <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{error}</span>
                  </div>
                )}

                {forgotStep === 'request' ? (
                  <>
                    <div className={`input-field ${fieldErrors.forgotIdentifier ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                      <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                      <input
                        type="text"
                        required
                        value={forgotIdentifier}
                        onChange={(e) => {
                          setForgotIdentifier(sanitizeIdentifierInput(e.target.value));
                          clearFieldError('forgotIdentifier');
                        }}
                        placeholder="Registered email or 10-digit mobile"
                      />
                    </div>
                    {fieldErrors.forgotIdentifier && (
                      <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                        {fieldErrors.forgotIdentifier}
                      </p>
                    )}
                    <button type="submit" disabled={loading} className="auth-btn">
                      {loading ? 'Sending OTP...' : 'Send Reset OTP'}
                    </button>
                  </>
                ) : (
                  <>
                    {forgotOtpPreview && (
                      <div className="w-full max-w-[380px] mb-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                        <div className="flex items-center justify-between font-semibold">
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-amber-600" />
                            Reset OTP (Preview)
                          </span>
                          <span className="flex items-center gap-1 font-mono text-[11px] text-amber-700">
                            <Clock className="w-3 h-3" />
                            {forgotSecondsLeft > 0 ? formatCountdown(forgotSecondsLeft) : 'Expired'}
                          </span>
                        </div>
                        <div className="font-mono text-lg font-extrabold tracking-[0.25em] text-slate-900 bg-white/80 rounded-lg py-1.5 text-center border border-amber-200/80 select-all">
                          {forgotOtpPreview}
                        </div>
                        {forgotSentTo && (
                          <p className="text-[11px] text-amber-800 text-center">
                            Sent to {forgotSentTo.email}
                            {forgotSentTo.mobile ? ` & ${forgotSentTo.mobile}` : ''} • Valid for 5 mins
                          </p>
                        )}
                      </div>
                    )}

                    <div className={`input-field ${fieldErrors.forgotOtp ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                      <KeyRound className="w-4 h-4 text-neutral-400 shrink-0" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={forgotOtp}
                        onChange={(e) => {
                          setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                          clearFieldError('forgotOtp');
                        }}
                        placeholder="Enter 6-digit OTP"
                      />
                    </div>
                    {fieldErrors.forgotOtp && (
                      <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                        {fieldErrors.forgotOtp}
                      </p>
                    )}

                    <div className={`input-field ${fieldErrors.forgotNewPassword ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                      <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                      <input
                        type={showForgotPassword ? 'text' : 'password'}
                        required
                        value={forgotNewPassword}
                        onChange={(e) => {
                          setForgotNewPassword(e.target.value);
                          clearFieldError('forgotNewPassword');
                        }}
                        placeholder="New password (min 8, letter + number)"
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotPassword(!showForgotPassword)}
                        className="text-neutral-400 hover:text-neutral-700 shrink-0 cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showForgotPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.forgotNewPassword && (
                      <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                        {fieldErrors.forgotNewPassword}
                      </p>
                    )}

                    <div className={`input-field ${fieldErrors.forgotConfirmPassword ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                      <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                      <input
                        type={showForgotPassword ? 'text' : 'password'}
                        required
                        value={forgotConfirmPassword}
                        onChange={(e) => {
                          setForgotConfirmPassword(e.target.value);
                          clearFieldError('forgotConfirmPassword');
                        }}
                        placeholder="Confirm new password"
                      />
                    </div>
                    {fieldErrors.forgotConfirmPassword && (
                      <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                        {fieldErrors.forgotConfirmPassword}
                      </p>
                    )}

                    <div className="w-full max-w-[380px] flex items-center justify-between mt-1 text-xs">
                      <button
                        type="button"
                        onClick={handleRequestForgotOtp}
                        disabled={loading}
                        className="font-semibold text-[#009973] hover:underline cursor-pointer"
                      >
                        Resend OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => setForgotStep('request')}
                        className="text-neutral-500 hover:text-neutral-800 cursor-pointer"
                      >
                        Change email/mobile
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || forgotSecondsLeft <= 0}
                      className="auth-btn"
                    >
                      {loading ? 'Resetting...' : 'Reset Password'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setIsForgotMode(false);
                  }}
                  className="mt-3 text-xs font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </form>
            )}

            {/* SIGN UP FORM (WITH 5-MIN MOBILE & EMAIL OTP) */}
            <form
              className="sign-up-form"
              noValidate
              onSubmit={signupStep === 'details' ? handleRequestSignupOtp : handleVerifySignupOtp}
            >
              <h2 className="title">{signupStep === 'details' ? 'Sign up' : 'Verify OTPs'}</h2>
              <p className="subtitle">
                {signupStep === 'details'
                  ? 'Free account with ₹5,00,000 virtual cash'
                  : 'Enter the separate 6-digit OTPs sent to your email & mobile'}
              </p>

              {error && isSignUp && (
                <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {signupStep === 'details' ? (
                <>
                  <div className={`input-field ${fieldErrors.signupName ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                    <User className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      required
                      value={signupName}
                      onChange={(e) => {
                        setSignupName(e.target.value);
                        clearFieldError('signupName');
                      }}
                      placeholder="Full name"
                    />
                  </div>
                  {fieldErrors.signupName && (
                    <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                      {fieldErrors.signupName}
                    </p>
                  )}

                  <div className={`input-field ${fieldErrors.signupEmail ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                    <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => {
                        setSignupEmail(e.target.value);
                        clearFieldError('signupEmail');
                      }}
                      placeholder="Email address"
                    />
                  </div>
                  {fieldErrors.signupEmail && (
                    <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                      {fieldErrors.signupEmail}
                    </p>
                  )}

                  <div className={`input-field ${fieldErrors.signupMobile ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                    <Phone className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={signupMobile}
                      onChange={(e) => {
                        setSignupMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                        clearFieldError('signupMobile');
                      }}
                      placeholder="Mobile number (10 digits)"
                    />
                  </div>
                  {fieldErrors.signupMobile && (
                    <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                      {fieldErrors.signupMobile}
                    </p>
                  )}

                  <div className={`input-field ${fieldErrors.signupPassword ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                    <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type={showSignupPassword ? 'text' : 'password'}
                      required
                      value={signupPassword}
                      onChange={(e) => {
                        setSignupPassword(e.target.value);
                        clearFieldError('signupPassword');
                      }}
                      placeholder="Password (min 8, letter + number)"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPassword(!showSignupPassword)}
                      className="text-neutral-400 hover:text-neutral-700 shrink-0 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.signupPassword && (
                    <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                      {fieldErrors.signupPassword}
                    </p>
                  )}

                  <button type="submit" disabled={loading} className="auth-btn">
                    {loading && isSignUp ? 'Sending OTP...' : 'Send Verification OTP'}
                  </button>
                </>
              ) : (
                <>
                  {signupOtpPreview && (
                    <div className="w-full max-w-[380px] mb-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-2">
                      <div className="flex items-center justify-between font-semibold">
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          OTP Previews
                        </span>
                        <span className="flex items-center gap-1 font-mono text-[11px] text-emerald-700">
                          <Clock className="w-3 h-3" />
                          {signupSecondsLeft > 0 ? formatCountdown(signupSecondsLeft) : 'Expired'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-white rounded-lg p-1.5 text-center border border-emerald-200">
                          <span className="block text-[10px] font-semibold text-emerald-700 truncate">
                            Email ({signupSentTo?.email || 'Email'})
                          </span>
                          <span className="font-mono text-base font-extrabold tracking-[0.18em] text-slate-900 select-all">
                            {signupOtpPreview.email}
                          </span>
                        </div>
                        <div className="bg-white rounded-lg p-1.5 text-center border border-emerald-200">
                          <span className="block text-[10px] font-semibold text-emerald-700 truncate">
                            Mobile ({signupSentTo?.mobile || 'Mobile'})
                          </span>
                          <span className="font-mono text-base font-extrabold tracking-[0.18em] text-slate-900 select-all">
                            {signupOtpPreview.mobile}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className={`input-field ${fieldErrors.signupEmailOtp ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                    <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={signupEmailOtp}
                      onChange={(e) => {
                        setSignupEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        clearFieldError('signupEmailOtp');
                      }}
                      placeholder="Enter 6-digit Email OTP"
                    />
                  </div>
                  {fieldErrors.signupEmailOtp && (
                    <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                      {fieldErrors.signupEmailOtp}
                    </p>
                  )}

                  <div className={`input-field ${fieldErrors.signupMobileOtp ? '!border-rose-400 !bg-rose-50/40' : ''}`}>
                    <Phone className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={signupMobileOtp}
                      onChange={(e) => {
                        setSignupMobileOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        clearFieldError('signupMobileOtp');
                      }}
                      placeholder="Enter 6-digit Mobile OTP"
                    />
                  </div>
                  {fieldErrors.signupMobileOtp && (
                    <p className="w-full max-w-[420px] -mt-1 mb-1 px-1 text-left text-[11px] font-medium text-rose-600">
                      {fieldErrors.signupMobileOtp}
                    </p>
                  )}

                  <div className="w-full max-w-[380px] flex items-center justify-between mt-1 text-xs">
                    <button
                      type="button"
                      onClick={handleRequestSignupOtp}
                      disabled={loading}
                      className="font-semibold text-[#009973] hover:underline cursor-pointer"
                    >
                      Resend OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSignupStep('details');
                      }}
                      className="text-neutral-500 hover:text-neutral-800 cursor-pointer"
                    >
                      Edit details
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || signupSecondsLeft <= 0}
                    className="auth-btn"
                  >
                    {loading && isSignUp ? 'Verifying...' : 'Verify & Create Account'}
                  </button>
                </>
              )}
            </form>
          </div>
        </div>

        <div className="panels-container">
          <div className="panel left-panel">
            <div className="content">
              <Link
                to="/"
                className="inline-block mb-7 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Profit<span className="text-[#00d084]">Sheets</span>
                </div>
                <p className="!p-0 !mt-1 text-xs uppercase tracking-[0.2em] text-slate-300/80 font-medium">
                  Investments made simple
                </p>
              </Link>
              <h3>New here?</h3>
              <p>
                Join ProfitSheets today and explore live NSE &amp; BSE quotes, audited financials, and ₹5,00,000 paper trading.
              </p>
              <button
                type="button"
                className="btn-transparent"
                onClick={() => switchMode(true)}
              >
                Sign up
              </button>
            </div>
          </div>

          <div className="panel right-panel">
            <div className="content">
              <Link
                to="/"
                className="inline-block mb-7 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Profit<span className="text-[#00d084]">Sheets</span>
                </div>
                <p className="!p-0 !mt-1 text-xs uppercase tracking-[0.2em] text-slate-300/80 font-medium">
                  Investments made simple
                </p>
              </Link>
              <h3>One of us?</h3>
              <p>
                Welcome back! Sign in to continue tracking your watchlist, holdings, and trade journal.
              </p>
              <button
                type="button"
                className="btn-transparent"
                onClick={() => switchMode(false)}
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

