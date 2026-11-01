const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    if (sequelize.models?.ClientePropiedad) return sequelize.models.ClientePropiedad;
    return sequelize.define('ClientePropiedad', {
        id_usuario: {
            type: DataTypes.UUID,
            primaryKey: true,
            field: 'id_usuario',
            references: {
                model: 'cliente',
                key: 'id_usuario'
            },
            onDelete: 'CASCADE'
        },
        id_propiedad: {
            type: DataTypes.UUID,
            allowNull: false,
            primaryKey: true,
            field: 'id_propiedad',
            references: {
                model: 'propiedad',
                key: 'id_propiedad'
            },
            onDelete: 'CASCADE'
        }
    }, {
        tableName: 'cliente_propiedad',
        timestamps: false
    });
};