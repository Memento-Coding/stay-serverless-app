const { DataTypes, Sequelize } = require('sequelize');

// Modelo Usuario (tabla "usuario")
function defineUsuario(sequelize) {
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
        cognito_sub: {
            type: DataTypes.STRING(100),
            allowNull: true,
            field: 'cognito_sub'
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
    }, { tableName: 'usuario', timestamps: false });
}

// Modelo Cliente (tabla "cliente")
function defineCliente(sequelize) {
    return sequelize.define('Cliente', {
        id_usuario: {
            type: DataTypes.UUID,
            primaryKey: true,
            field: 'id_usuario'
        },
        suscrito: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'suscrito'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'eliminado'
        }
    }, { tableName: 'cliente', timestamps: false });
}

// Modelo Propietario (tabla "propietario")
function definePropietario(sequelize) {
    return sequelize.define('Propietario', {
        id_usuario: {
            type: DataTypes.UUID,
            primaryKey: true,
            field: 'id_usuario'
        },
        foto_nit: {
            type: DataTypes.STRING(500),
            allowNull: true,
            field: 'foto_nit'
        },
        foto_cedula: {
            type: DataTypes.STRING(500),
            allowNull: true,
            field: 'foto_cedula'
        },
        eliminado: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'eliminado'
        }
    }, { tableName: 'propietario', timestamps: false });
}

module.exports = { defineUsuario, defineCliente, definePropietario };
