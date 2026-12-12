import jwt from 'jsonwebtoken';

export const generateToken = (payload, expiresIn = '7d') => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
};

export const verifyToken = (token) => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET not set');
  return jwt.verify(token, process.env.JWT_SECRET);
};

export const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();
