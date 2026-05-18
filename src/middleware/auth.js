const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');

const extractToken = (req) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  if (req.cookies && req.cookies.token) return req.cookies.token;
  return null;
};

const authenticate = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next(ApiError.unauthorized('Authentication token missing'));

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      return next(ApiError.unauthorized('Invalid or expired token'));
    }

    const user = await User.findById(payload.sub).select('-password');
    if (!user) return next(ApiError.unauthorized('User no longer exists'));
    if (user.tokenVersion !== payload.tv) {
      return next(ApiError.unauthorized('Session has been revoked'));
    }

    req.user = user;
    req.token = token;
    return next();
  } catch (err) {
    return next(err);
  }
};

module.exports = { authenticate };
