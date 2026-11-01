const { DataTypes, Sequelize } = require('sequelize');

/**
 * Modelo Sequelize para la tabla `preferencias`.
 * Esquema real (RDS database-stay):
 *   id_preferencia uuid PK default uuidv7()
 *   nombre         varchar(100)
 *   id_cliente     uuid NOT NULL FK -> cliente(id_usuario)
 */
module.exports = (sequelize) => {
    if (sequelize.models?.Preferencias) return sequelize.models.Preferencias;
    return sequelize.define('Preferencias', {
        id_preferencia: {
            type: DataTypes.UUID,
            defaultValue: Sequelize.literal('uuidv7()'),
            primaryKey: true,
            field: 'id_preferencia'
        },
        nombre: {
            type: DataTypes.STRING(100),
            allowNull: true,
            field: 'nombre'
        },
        id_cliente: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'id_cliente'
        }
    }, {
        tableName: 'preferencias',
        timestamps: false
    });
};
