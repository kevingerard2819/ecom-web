const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

class AuthService {
  generateTokens(user) {
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role
    };

    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    const refreshToken = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });

    return { accessToken, refreshToken };
  }

  async register(email, password, role = 'user') {
    // Check if user exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      const error = new Error('Email already registered');
      error.statusCode = 409;
      throw error;
    }

    // Create user
    const user = await User.create({ email, password, role });
    logger.info(`New user registered: ${email}`);

    // Generate tokens
    const tokens = this.generateTokens(user);
    
    // Save refresh token
    await user.update({ refreshToken: tokens.refreshToken });

    return {
      user: user.toSafeObject(),
      ...tokens
    };
  }

  async login(email, password) {
    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      const error = new Error('Invalid credentials');
      error.statusCode = 401;
      throw error;
    }

    // Check if user is active
    if (!user.isActive) {
      const error = new Error('Account is deactivated');
      error.statusCode = 403;
      throw error;
    }

    // Verify password
    const isValidPassword = await user.comparePassword(password);
    if (!isValidPassword) {
      const error = new Error('Invalid credentials');
      error.statusCode = 401;
      throw error;
    }

    // Generate tokens
    const tokens = this.generateTokens(user);

    // Update last login and refresh token
    await user.update({ 
      lastLogin: new Date(),
      refreshToken: tokens.refreshToken
    });

    logger.info(`User logged in: ${email}`);

    return {
      user: user.toSafeObject(),
      ...tokens
    };
  }

  async refreshToken(refreshToken) {
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, JWT_SECRET);
      
      // Find user with matching refresh token
      const user = await User.findOne({ 
        where: { 
          id: decoded.id,
          refreshToken: refreshToken
        }
      });

      if (!user) {
        const error = new Error('Invalid refresh token');
        error.statusCode = 401;
        throw error;
      }

      // Generate new tokens
      const tokens = this.generateTokens(user);
      
      // Update refresh token
      await user.update({ refreshToken: tokens.refreshToken });

      return tokens;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        const err = new Error('Refresh token expired');
        err.statusCode = 401;
        throw err;
      }
      throw error;
    }
  }

  async logout(userId) {
    await User.update(
      { refreshToken: null },
      { where: { id: userId } }
    );
    logger.info(`User logged out: ${userId}`);
  }

  async getMe(userId) {
    const user = await User.findByPk(userId);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    return user.toSafeObject();
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findByPk(userId);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    const isValidPassword = await user.comparePassword(currentPassword);
    if (!isValidPassword) {
      const error = new Error('Current password is incorrect');
      error.statusCode = 400;
      throw error;
    }

    await user.update({ password: newPassword });
    logger.info(`Password changed for user: ${userId}`);

    return { message: 'Password changed successfully' };
  }
}

module.exports = new AuthService();
