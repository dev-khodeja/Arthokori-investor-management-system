import rateLimit from 'express-rate-limit';

const isLocalDev = (req) => {
  const host = req.headers.host || '';
  return process.env.NODE_ENV !== 'production' && (host.includes('localhost') || host.includes('127.0.0.1'));
};

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10,
  message: { success: false, message: 'Too many login attempts. Please try again after 15 minutes.' },
  standardHeaders: true, legacyHeaders: false,
  skip: isLocalDev,
});

export const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, max: 5,
  message: { success: false, message: 'Too many OTP requests. Please try again after 10 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: isLocalDev,
});

export const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 10,
  message: { success: false, message: 'Too many signups from this IP. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: isLocalDev,
});

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 800 : 8000,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: isLocalDev,
});
