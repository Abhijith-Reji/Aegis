const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { ForbiddenError, UnauthorizedError } = require('../utils/errors');
const { normalizeEmail } = require('../utils/validation');

class AuthService {
  constructor({ userRepository, jwtSecret, jwtExpiresIn }) {
    this.userRepository = userRepository;
    this.jwtSecret = jwtSecret;
    this.jwtExpiresIn = jwtExpiresIn;
  }

  async login(credentials) {
    const email = normalizeEmail(credentials.email);
    const user = await this.userRepository.findByEmail(email);

    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(
      credentials.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    if (user.status !== 'active') {
      throw new ForbiddenError('This account is currently inactive.');
    }

    return {
      accessToken: this.createAccessToken(user),
      user: this.sanitizeUser(user),
    };
  }

  async getCurrentUser(userId) {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new UnauthorizedError('This session is no longer valid.');
    }

    if (user.status !== 'active') {
      throw new ForbiddenError('This account is currently inactive.');
    }

    return this.sanitizeUser(user);
  }

  createAccessToken(user) {
    return jwt.sign(
      {
        email: user.email,
        role: user.role,
        sub: user.id,
      },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn },
    );
  }

  verifyAccessToken(token) {
    try {
      const payload = jwt.verify(token, this.jwtSecret);

      if (!payload || typeof payload !== 'object' || !payload.sub) {
        throw new UnauthorizedError('Invalid or expired authentication token.');
      }

      return {
        email: payload.email,
        role: payload.role,
        userId: payload.sub,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }

      throw new UnauthorizedError('Invalid or expired authentication token.');
    }
  }

  sanitizeUser(user) {
    return {
      email: user.email,
      id: user.id,
      name: user.name,
      role: user.role,
      status: user.status,
    };
  }
}

module.exports = {
  AuthService,
};
