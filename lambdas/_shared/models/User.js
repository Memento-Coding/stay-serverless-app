const { DataTypes, Sequelize } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define('Usuario', {
        id_usuario: {
            type: DataTypes.UUID,
            defaultValue: Sequelize.literal('uuidv7()'),
            primaryKey: true,
            field: 'id_usuario'
        },
        nombre: {
            type: DataTypes.STRING(100),
            allowNull: false,
            field: 'nombre'
        },
        correo_electronico: {
            type: DataTypes.STRING(150),
            allowNull: false,
            unique: true,
            field: 'correo_electronico'
        },
        contrasena: {
            type: DataTypes.STRING(255),
            allowNull: false,
            field: 'contrasena'
        },
        edad: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: 'edad'
        },
        foto_perfil: {
            type: DataTypes.STRING(500),
            allowNull: true,
            field: 'foto_perfil'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'eliminado'
        }
    }, {
        tableName: 'usuario',
        timestamps: false
    });
};
