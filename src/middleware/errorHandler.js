const mongoose = require('mongoose');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const config = require('../config');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for field "${err.path}"`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value for "${field}"`;
    details = err.keyValue;
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    message = err.message;
  }

  const body = {
    success: false,
    error: { message },
  };
  if (details) body.error.details = details;
  if (config.env !== 'production' && !(err instanceof ApiError)) {
    body.error.stack = err.stack;
  }

  if (config.env !== 'test') {
    // eslint-disable-next-line no-console
    console.error(`[${req.method} ${req.originalUrl}] ${statusCode} - ${message}`);
    if (statusCode >= 500) console.error(err);
  }

  res.status(statusCode).json(body);
};

const notFoundHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
};

module.exports = { errorHandler, notFoundHandler };
