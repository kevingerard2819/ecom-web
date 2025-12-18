const { Product, Category } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');

class ProductService {
  async getProducts(query) {
    const {
      page = 1,
      limit = 20,
      category,
      search,
      minPrice,
      maxPrice,
      inStock,
      featured,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      tags
    } = query;

    const where = { isActive: true };
    const offset = (page - 1) * limit;

    // Filters
    if (category) {
      const cat = await Category.findOne({ where: { slug: category } });
      if (cat) where.categoryId = cat.id;
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
        { sku: { [Op.iLike]: `%${search}%` } }
      ];
    }

    if (minPrice) where.price = { ...where.price, [Op.gte]: minPrice };
    if (maxPrice) where.price = { ...where.price, [Op.lte]: maxPrice };
    if (inStock === 'true') where.quantity = { [Op.gt]: 0 };
    if (featured === 'true') where.isFeatured = true;
    if (tags) where.tags = { [Op.overlap]: tags.split(',') };

    const { count, rows } = await Product.findAndCountAll({
      where,
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset
    });

    return {
      products: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    };
  }

  async getProductById(id) {
    const product = await Product.findByPk(id, {
      include: [{ model: Category, as: 'category' }]
    });

    if (!product) {
      const error = new Error('Product not found');
      error.statusCode = 404;
      throw error;
    }

    return product;
  }

  async getProductBySlug(slug) {
    const product = await Product.findOne({
      where: { slug, isActive: true },
      include: [{ model: Category, as: 'category' }]
    });

    if (!product) {
      const error = new Error('Product not found');
      error.statusCode = 404;
      throw error;
    }

    return product;
  }

  async createProduct(data) {
    // Generate SKU if not provided
    if (!data.sku) {
      data.sku = `SKU-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    }

    const product = await Product.create(data);
    logger.info(`Product created: ${product.id}`);
    
    return this.getProductById(product.id);
  }

  async updateProduct(id, data) {
    const product = await Product.findByPk(id);

    if (!product) {
      const error = new Error('Product not found');
      error.statusCode = 404;
      throw error;
    }

    await product.update(data);
    logger.info(`Product updated: ${id}`);
    
    return this.getProductById(id);
  }

  async deleteProduct(id) {
    const product = await Product.findByPk(id);

    if (!product) {
      const error = new Error('Product not found');
      error.statusCode = 404;
      throw error;
    }

    // Soft delete by setting isActive to false
    await product.update({ isActive: false });
    logger.info(`Product deleted: ${id}`);
    
    return { message: 'Product deleted successfully' };
  }

  async updateInventory(id, quantity, operation = 'set') {
    const product = await Product.findByPk(id);

    if (!product) {
      const error = new Error('Product not found');
      error.statusCode = 404;
      throw error;
    }

    let newQuantity;
    switch (operation) {
      case 'add':
        newQuantity = product.quantity + quantity;
        break;
      case 'subtract':
        newQuantity = Math.max(0, product.quantity - quantity);
        break;
      default:
        newQuantity = quantity;
    }

    await product.update({ quantity: newQuantity });
    logger.info(`Inventory updated for product ${id}: ${newQuantity}`);
    
    return product;
  }

  async checkInventory(items) {
    const results = [];
    
    for (const item of items) {
      const product = await Product.findByPk(item.productId);
      results.push({
        productId: item.productId,
        requested: item.quantity,
        available: product ? product.quantity : 0,
        inStock: product ? product.quantity >= item.quantity : false
      });
    }
    
    return results;
  }

  async getFeaturedProducts(limit = 10) {
    return Product.findAll({
      where: { isActive: true, isFeatured: true },
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
      limit,
      order: [['createdAt', 'DESC']]
    });
  }
}

module.exports = new ProductService();
