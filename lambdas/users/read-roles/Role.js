const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Role', {
        id_rol: {
            type: DataTypes.UUID,
            primaryKey: true,
            field: 'id_rol'
        },
        nombre: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'nombre'
        }
    }, {
        tableName: 'roles',
        timestamps: false
    });
};
