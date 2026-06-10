const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Evento', {
        id_evento: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
            field: 'id_evento'
        },
        nombre: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'nombre'
        },
        fecha_hora_inicio: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'fecha_hora_inicio'
        },
        fecha_hora_fin: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'fecha_hora_fin'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'eliminado'
        }
    }, {
        tableName: 'evento',
        timestamps: false
    });
};
