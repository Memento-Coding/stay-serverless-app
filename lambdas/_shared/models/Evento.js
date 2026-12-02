const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    if (sequelize.models?.Evento) return sequelize.models.Evento;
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
            allowNull: false,
            field: 'fecha_hora_inicio'
        },
        fecha_hora_fin: {
            type: DataTypes.DATE,
            allowNull: false,
            field: 'fecha_hora_fin'
        },
        // URL pública de la foto del evento (migración 004), o null.
        foto: {
            type: DataTypes.STRING(500),
            allowNull: true,
            field: 'foto'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'eliminado'
        },
        // FEAT-002: promedio DERIVADO (0.00..5.00) y numero de calificaciones
        // validas del evento. Los recalcula el flujo de calificaciones con
        // AVG/COUNT tras cada upsert/update/delete. MODELO DUPLICADO POR CARPETA
        // (patron categorias_store): mantener sincronizado con las demas copias
        // en lambdas/events/*.
        calificacion_promedio: {
            type: DataTypes.DECIMAL(3, 2),
            allowNull: true,
            defaultValue: 0,
            field: 'calificacion_promedio'
        },
        total_calificaciones: {
            type: DataTypes.INTEGER,
            allowNull: true,
            defaultValue: 0,
            field: 'total_calificaciones'
        }
    }, {
        tableName: 'evento',
        timestamps: false
    });
};
