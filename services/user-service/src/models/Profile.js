const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Profile = sequelize.define('Profile', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
    field: 'user_id'
  },
  firstName: {
    type: DataTypes.STRING(100),
    field: 'first_name'
  },
  lastName: {
    type: DataTypes.STRING(100),
    field: 'last_name'
  },
  phone: {
    type: DataTypes.STRING(20)
  },
  dateOfBirth: {
    type: DataTypes.DATEONLY,
    field: 'date_of_birth'
  },
  avatarUrl: {
    type: DataTypes.STRING(500),
    field: 'avatar_url'
  }
}, {
  tableName: 'profiles'
});

Profile.prototype.toJSON = function() {
  return {
    id: this.id,
    userId: this.userId,
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: `${this.firstName || ''} ${this.lastName || ''}`.trim(),
    phone: this.phone,
    dateOfBirth: this.dateOfBirth,
    avatarUrl: this.avatarUrl,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
};

module.exports = Profile;
