const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Product = sequelize.define('Product', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  sku: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  slug: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true
  },
  description: {
    type: DataTypes.TEXT
  },
  shortDescription: {
    type: DataTypes.STRING(500),
    field: 'short_description'
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 0
    }
  },
  compareAtPrice: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'compare_at_price'
  },
  costPrice: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'cost_price'
  },
  quantity: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: 0
    }
  },
  lowStockThreshold: {
    type: DataTypes.INTEGER,
    defaultValue: 10,
    field: 'low_stock_threshold'
  },
  categoryId: {
    type: DataTypes.UUID,
    field: 'category_id'
  },
  images: {
    type: DataTypes.JSONB,
    defaultValue: []
  },
  attributes: {
    type: DataTypes.JSONB,
    defaultValue: {}
  },
  tags: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: []
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active'
  },
  isFeatured: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_featured'
  },
  weight: {
    type: DataTypes.DECIMAL(8, 2)
  },
  dimensions: {
    type: DataTypes.JSONB,
    defaultValue: {}
  }
}, {
  tableName: 'products',
  hooks: {
    beforeValidate: (product) => {
      if (product.name && !product.slug) {
        product.slug = product.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
      }
    }
  }
});

// Virtual fields
Product.prototype.toJSON = function() {
  const values = { ...this.get() };
  values.inStock = values.quantity > 0;
  values.isLowStock = values.quantity > 0 && values.quantity <= values.lowStockThreshold;
  values.discount = values.compareAtPrice 
    ? Math.round((1 - values.price / values.compareAtPrice) * 100) 
    : 0;
  return values;
};

module.exports = Product;
