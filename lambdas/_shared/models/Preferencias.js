const { DataTypes, Sequelize } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Preferencias', {
        id_preferencia: {
            type: DataTypes.UUID,
            defaultValue: Sequelize.literal('uuidv7()'),
            primaryKey: true,
            field: 'id_preferencia'
        },
        nombre: {
            type: DataTypes.STRING(100),
            allowNull: true,
            field: 'nombre'
        },
        id_cliente: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'id_cliente',
            references: {
                model: 'cliente',
                key: 'id_usuario'
            }
        }
    }, {
        tableName: 'preferencias',
        timestamps: false
    });
};