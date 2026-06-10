const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Cliente', {
        id_usuario: {
            type: DataTypes.UUID,
            primaryKey: true,
            field: 'id_usuario'
        },
        suscrito: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'suscrito'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'eliminado'
        }
    }, {
        tableName: 'cliente',
        timestamps: false
    });
};