const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Propietario', {
        id_usuario: {
            type: DataTypes.UUID,
            primaryKey: true,
            field: 'id_usuario'
        },
        foto_nit: {
            type: DataTypes.STRING(500),
            allowNull: true,
            field: 'foto_nit'
        },
        foto_cedula: {
            type: DataTypes.STRING(500),
            allowNull: true,
            field: 'foto_cedula'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'eliminado'
        }
    }, {
        tableName: 'propietario',
        timestamps: false
    });
};