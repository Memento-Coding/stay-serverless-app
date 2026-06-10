const { DataTypes, Sequelize } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Rol', {
        id_rol: {
            type: DataTypes.UUID,
            defaultValue: Sequelize.literal('uuid_generate_v7()'),
            primaryKey: true,
            field: 'id_rol'
        },
        nombre: {
            type: DataTypes.STRING(50),
            allowNull: false,
            field: 'nombre'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'eliminado'
        }
    }, {
        tableName: 'rol',
        timestamps: false
    });
};
