const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    if (sequelize.models?.Propiedad) return sequelize.models.Propiedad;
    return sequelize.define('Propiedad', {
        id_propiedad: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
            field: 'id_propiedad'
        },
        nombre: {
            type: DataTypes.STRING(150),
            allowNull: false,
            field: 'nombre'
        },
        descripcion: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: 'descripcion'
        },
        categoria: {
            type: DataTypes.STRING(50),
            allowNull: true,
            field: 'categoria'
        },
        direccion: {
            type: DataTypes.STRING(255),
            allowNull: false,
            field: 'direccion'
        },
        nit: {
            type: DataTypes.STRING(10),
            allowNull: true,
            unique: true,
            field: 'nit'
        },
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
        id_propietario: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'id_propietario'
        },
        // FEAT-002: promedio DERIVADO (0.00..5.00) y numero de calificaciones
        // validas de la propiedad. Los recalcula el flujo de calificaciones con
        // AVG/COUNT tras cada upsert/update/delete. MODELO DUPLICADO POR CARPETA
        // (patron categorias_store): mantener sincronizado con las demas copias
        // en lambdas/propiedad/*.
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
        tableName: 'propiedad',
        timestamps: false
    });
};