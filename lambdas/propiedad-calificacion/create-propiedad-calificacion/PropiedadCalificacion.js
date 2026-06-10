const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('PropiedadCalificacion', {
        id_propiedad: {
            type: DataTypes.UUID,
            allowNull: false,
            primaryKey: true,
            field: 'id_propiedad'
        },
        id_calificacion: {
            type: DataTypes.UUID,
            allowNull: false,
            unique: true,
            field: 'id_calificacion'
        }
    }, {
        tableName: 'propiedad_calificacion',
        timestamps: false
    });
};