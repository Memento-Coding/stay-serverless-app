const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('EventoCalificacion', {
        id_evento: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            field: 'id_evento'
        },
        id_calificacion: {
            type: DataTypes.UUID,
            allowNull: false,
            unique: true,
            field: 'id_calificacion'
        }
    }, {
        tableName: 'evento_calificacion',
        timestamps: false
    });
};