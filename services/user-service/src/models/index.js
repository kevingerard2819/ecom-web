const Profile = require('./Profile');
const Address = require('./Address');

// Associations
Profile.hasMany(Address, { foreignKey: 'userId', sourceKey: 'userId', as: 'addresses' });
Address.belongsTo(Profile, { foreignKey: 'userId', targetKey: 'userId', as: 'profile' });

module.exports = {
  Profile,
  Address
};
