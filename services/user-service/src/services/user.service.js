const { Profile, Address } = require('../models');
const logger = require('../utils/logger');

class UserService {
  async getProfile(userId) {
    let profile = await Profile.findOne({ 
      where: { userId },
      include: [{ model: Address, as: 'addresses' }]
    });

    if (!profile) {
      // Create empty profile if doesn't exist
      profile = await Profile.create({ userId });
      profile = await Profile.findOne({ 
        where: { userId },
        include: [{ model: Address, as: 'addresses' }]
      });
    }

    return profile;
  }

  async updateProfile(userId, data) {
    let profile = await Profile.findOne({ where: { userId } });

    if (!profile) {
      profile = await Profile.create({ userId, ...data });
    } else {
      await profile.update(data);
    }

    logger.info(`Profile updated for user: ${userId}`);
    return profile;
  }

  async deleteProfile(userId) {
    const profile = await Profile.findOne({ where: { userId } });
    if (!profile) {
      const error = new Error('Profile not found');
      error.statusCode = 404;
      throw error;
    }

    // Delete associated addresses
    await Address.destroy({ where: { userId } });
    await profile.destroy();

    logger.info(`Profile deleted for user: ${userId}`);
    return { message: 'Profile deleted successfully' };
  }
}

module.exports = new UserService();
