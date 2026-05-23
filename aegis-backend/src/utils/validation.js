const { ValidationError } = require('./errors');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  if (typeof email !== 'string') {
    throw new ValidationError('Email address must be a string.');
  }

  return email.trim().toLowerCase();
}

function validateLoginPayload(payload) {
  const details = [];

  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('A JSON body is required for login.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!email) {
    details.push({ field: 'email', message: 'Email is required.' });
  } else if (!EMAIL_PATTERN.test(email)) {
    details.push({ field: 'email', message: 'Enter a valid email address.' });
  }

  if (!password.trim()) {
    details.push({ field: 'password', message: 'Password is required.' });
  } else if (password.length < 8) {
    details.push({
      field: 'password',
      message: 'Password must be at least 8 characters long.',
    });
  }

  if (details.length > 0) {
    throw new ValidationError('Login validation failed.', details);
  }

  return {
    email: normalizeEmail(email),
    password,
  };
}

module.exports = {
  normalizeEmail,
  validateLoginPayload,
};
