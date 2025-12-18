const { Address } = require('../models');
const logger = require('../utils/logger');

class AddressService {
  async getAddresses(userId) {
    return Address.findAll({ 
      where: { userId },
      order: [['isDefault', 'DESC'], ['createdAt', 'DESC']]
    });
  }

  async getAddressById(userId, addressId) {
    const address = await Address.findOne({ 
      where: { id: addressId, userId } 
    });

    if (!address) {
      const error = new Error('Address not found');
      error.statusCode = 404;
      throw error;
    }

    return address;
  }

  async createAddress(userId, data) {
    // If this is the first address or marked as default, handle default logic
    if (data.isDefault) {
      await Address.update(
        { isDefault: false },
        { where: { userId, type: data.type || 'shipping' } }
      );
    }

    // Check if this is the first address
    const existingCount = await Address.count({ where: { userId } });
    if (existingCount === 0) {
      data.isDefault = true;
    }

    const address = await Address.create({ userId, ...data });
    logger.info(`Address created for user: ${userId}`);
    return address;
  }

  async updateAddress(userId, addressId, data) {
    const address = await Address.findOne({ 
      where: { id: addressId, userId } 
    });

    if (!address) {
      const error = new Error('Address not found');
      error.statusCode = 404;
      throw error;
    }

    // Handle default address logic
    if (data.isDefault && !address.isDefault) {
      await Address.update(
        { isDefault: false },
        { where: { userId, type: address.type } }
      );
    }

    await address.update(data);
    logger.info(`Address updated: ${addressId}`);
    return address;
  }

  async deleteAddress(userId, addressId) {
    const address = await Address.findOne({ 
      where: { id: addressId, userId } 
    });

    if (!address) {
      const error = new Error('Address not found');
      error.statusCode = 404;
      throw error;
    }

    const wasDefault = address.isDefault;
    const addressType = address.type;
    
    await address.destroy();

    // If deleted address was default, make another one default
    if (wasDefault) {
      const nextAddress = await Address.findOne({ 
        where: { userId, type: addressType },
        order: [['createdAt', 'DESC']]
      });
      if (nextAddress) {
        await nextAddress.update({ isDefault: true });
      }
    }

    logger.info(`Address deleted: ${addressId}`);
    return { message: 'Address deleted successfully' };
  }

  async setDefaultAddress(userId, addressId) {
    const address = await Address.findOne({ 
      where: { id: addressId, userId } 
    });

    if (!address) {
      const error = new Error('Address not found');
      error.statusCode = 404;
      throw error;
    }

    // Remove default from other addresses of same type
    await Address.update(
      { isDefault: false },
      { where: { userId, type: address.type } }
    );

    await address.update({ isDefault: true });
    logger.info(`Default address set: ${addressId}`);
    return address;
  }
}

module.exports = new AddressService();
