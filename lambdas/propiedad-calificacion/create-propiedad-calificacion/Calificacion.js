const { DataTypes } = require('sequelize');

// MODELO DUPLICADO POR CARPETA (patron categorias_store): copia del modelo
// `calificacion` para que el handler de create-propiedad-calificacion pueda
// insertar/actualizar el rating directamente (FEAT-002). Mantener sincronizado
// con lambdas/calificacion/*/Calificacion.js.
module.exports = (sequelize) => {
    return sequelize.define('Calificacion', {
        id_calificacion: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
            field: 'id_calificacion'
        },
        comentario: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: 'comentario'
        },
        cantidad_estrellas: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'cantidad_estrellas',
            validate: {
                min: 1,
                max: 5
            }
        },
        fecha_publicacion: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            defaultValue: DataTypes.NOW,
            field: 'fecha_publicacion'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'eliminado'
        },
        id_cliente: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'id_cliente'
        },
        id_propiedad: {
            type: DataTypes.UUID,
            allowNull: true,
            field: 'id_propiedad'
        },
        id_evento: {
            type: DataTypes.UUID,
            allowNull: true,
            field: 'id_evento'
        }
    }, {
        tableName: 'calificacion',
        timestamps: false
    });
};
