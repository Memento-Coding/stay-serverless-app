const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    if (sequelize.models?.Calificacion) return sequelize.models.Calificacion;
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
        // FEAT-002: enlace directo de la calificacion a una propiedad o evento
        // (una fila usa a lo sumo uno de los dos). Nullable para conservar las
        // calificaciones historicas que llegaban por las tablas puente.
        // MODELO DUPLICADO POR CARPETA (patron categorias_store): mantener
        // sincronizado con las copias en update/delete-calificacion.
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