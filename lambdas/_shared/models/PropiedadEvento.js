const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    if (sequelize.models?.PropiedadEvento) return sequelize.models.PropiedadEvento;
    return sequelize.define('PropiedadEvento', {
        id_propiedad: {
            type: DataTypes.UUID,
            allowNull: false,
            primaryKey: true,
            field: 'id_propiedad'
        },
        id_evento: {
            type: DataTypes.UUID,
            allowNull: false,
            primaryKey: true,
            field: 'id_evento'
        }
    }, {
        tableName: 'propiedad_evento',
        timestamps: false
    });
};