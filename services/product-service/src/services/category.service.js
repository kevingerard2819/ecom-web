const { Category, Product } = require('../models');
const logger = require('../utils/logger');

class CategoryService {
  async getCategories(includeInactive = false) {
    const where = includeInactive ? {} : { isActive: true };
    
    return Category.findAll({
      where,
      include: [
        { model: Category, as: 'subcategories', where: { isActive: true }, required: false }
      ],
      order: [['name', 'ASC']]
    });
  }

  async getCategoryTree() {
    const categories = await Category.findAll({
      where: { isActive: true, parentId: null },
      include: [
        { 
          model: Category, 
          as: 'subcategories',
          where: { isActive: true },
          required: false,
          include: [
            { model: Category, as: 'subcategories', where: { isActive: true }, required: false }
          ]
        }
      ],
      order: [['name', 'ASC']]
    });

    return categories;
  }

  async getCategoryById(id) {
    const category = await Category.findByPk(id, {
      include: [
        { model: Category, as: 'subcategories' },
        { model: Category, as: 'parent' }
      ]
    });

    if (!category) {
      const error = new Error('Category not found');
      error.statusCode = 404;
      throw error;
    }

    return category;
  }

  async getCategoryBySlug(slug) {
    const category = await Category.findOne({
      where: { slug, isActive: true },
      include: [
        { model: Category, as: 'subcategories', where: { isActive: true }, required: false }
      ]
    });

    if (!category) {
      const error = new Error('Category not found');
      error.statusCode = 404;
      throw error;
    }

    return category;
  }

  async createCategory(data) {
    const category = await Category.create(data);
    logger.info(`Category created: ${category.id}`);
    return category;
  }

  async updateCategory(id, data) {
    const category = await Category.findByPk(id);

    if (!category) {
      const error = new Error('Category not found');
      error.statusCode = 404;
      throw error;
    }

    await category.update(data);
    logger.info(`Category updated: ${id}`);
    return category;
  }

  async deleteCategory(id) {
    const category = await Category.findByPk(id);

    if (!category) {
      const error = new Error('Category not found');
      error.statusCode = 404;
      throw error;
    }

    // Check if category has products
    const productCount = await Product.count({ where: { categoryId: id } });
    if (productCount > 0) {
      const error = new Error('Cannot delete category with products');
      error.statusCode = 400;
      throw error;
    }

    // Check if category has subcategories
    const subcategoryCount = await Category.count({ where: { parentId: id } });
    if (subcategoryCount > 0) {
      const error = new Error('Cannot delete category with subcategories');
      error.statusCode = 400;
      throw error;
    }

    await category.destroy();
    logger.info(`Category deleted: ${id}`);
    return { message: 'Category deleted successfully' };
  }

  async getCategoryProducts(slug, query) {
    const category = await Category.findOne({ where: { slug, isActive: true } });
    
    if (!category) {
      const error = new Error('Category not found');
      error.statusCode = 404;
      throw error;
    }

    const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'DESC' } = query;
    const offset = (page - 1) * limit;

    const { count, rows } = await Product.findAndCountAll({
      where: { categoryId: category.id, isActive: true },
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset
    });

    return {
      category,
      products: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    };
  }
}

module.exports = new CategoryService();
