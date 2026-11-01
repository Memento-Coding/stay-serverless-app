const defineUser = require('./User');
const defineCliente = require('./Cliente');
const definePropietario = require('./Propietario');
const definePropiedad = require('./Propiedad');
const definePreferencias = require('./Preferencias');
const defineEvento = require('./Evento');
const defineCalificacion = require('./Calificacion');
const defineClientePropiedad = require('./ClientePropiedad');
const definePropiedadEvento = require('./PropiedadEvento');
const definePropiedadCalificacion = require('./PropiedadCalificacion');
const defineEventoCalificacion = require('./EventoCalificacion');

function defineModel(sequelize, name, factory) {
    return sequelize.models?.[name] || factory(sequelize);
}

function initializeModels(sequelize) {
    const Usuario = defineModel(sequelize, 'Usuario', defineUser);
    const Cliente = defineModel(sequelize, 'Cliente', defineCliente);
    const Propietario = defineModel(sequelize, 'Propietario', definePropietario);
    const Propiedad = defineModel(sequelize, 'Propiedad', definePropiedad);
    const Preferencias = defineModel(sequelize, 'Preferencias', definePreferencias);
    const Evento = defineModel(sequelize, 'Evento', defineEvento);
    const Calificacion = defineModel(sequelize, 'Calificacion', defineCalificacion);
    const ClientePropiedad = defineModel(sequelize, 'ClientePropiedad', defineClientePropiedad);
    const PropiedadEvento = defineModel(sequelize, 'PropiedadEvento', definePropiedadEvento);
    const PropiedadCalificacion = defineModel(sequelize, 'PropiedadCalificacion', definePropiedadCalificacion);
    const EventoCalificacion = defineModel(sequelize, 'EventoCalificacion', defineEventoCalificacion);

    if (!Usuario.associations.cliente) {
        Usuario.hasOne(Cliente, { as: 'cliente', foreignKey: 'id_usuario', sourceKey: 'id_usuario' });
        Usuario.hasOne(Propietario, { as: 'propietario', foreignKey: 'id_usuario', sourceKey: 'id_usuario' });
    }
    if (!Cliente.associations.usuario) {
        Cliente.belongsTo(Usuario, { as: 'usuario', foreignKey: 'id_usuario', targetKey: 'id_usuario' });
        Cliente.hasMany(Preferencias, { as: 'preferencias', foreignKey: 'id_cliente', sourceKey: 'id_usuario' });
        Cliente.hasMany(Calificacion, { as: 'calificaciones', foreignKey: 'id_cliente', sourceKey: 'id_usuario' });
        Cliente.belongsToMany(Propiedad, {
            as: 'propiedades',
            through: ClientePropiedad,
            foreignKey: 'id_usuario',
            otherKey: 'id_propiedad'
        });
    }
    if (!Propietario.associations.usuario) {
        Propietario.belongsTo(Usuario, { as: 'usuario', foreignKey: 'id_usuario', targetKey: 'id_usuario' });
        Propietario.hasMany(Propiedad, { as: 'propiedades', foreignKey: 'id_propietario', sourceKey: 'id_usuario' });
    }
    if (!Propiedad.associations.propietario) {
        Propiedad.belongsTo(Propietario, { as: 'propietario', foreignKey: 'id_propietario', targetKey: 'id_usuario' });
        Propiedad.belongsToMany(Cliente, {
            as: 'clientes',
            through: ClientePropiedad,
            foreignKey: 'id_propiedad',
            otherKey: 'id_usuario'
        });
        Propiedad.belongsToMany(Evento, {
            as: 'eventos',
            through: PropiedadEvento,
            foreignKey: 'id_propiedad',
            otherKey: 'id_evento'
        });
        Propiedad.hasMany(Calificacion, { as: 'calificaciones', foreignKey: 'id_propiedad', sourceKey: 'id_propiedad' });
        Propiedad.hasOne(PropiedadCalificacion, {
            as: 'propiedadCalificacion',
            foreignKey: 'id_propiedad',
            sourceKey: 'id_propiedad'
        });
    }
    if (!Preferencias.associations.cliente) {
        Preferencias.belongsTo(Cliente, { as: 'cliente', foreignKey: 'id_cliente', targetKey: 'id_usuario' });
    }
    if (!Evento.associations.propiedades) {
        Evento.belongsToMany(Propiedad, {
            as: 'propiedades',
            through: PropiedadEvento,
            foreignKey: 'id_evento',
            otherKey: 'id_propiedad'
        });
        Evento.hasMany(Calificacion, { as: 'calificaciones', foreignKey: 'id_evento', sourceKey: 'id_evento' });
        Evento.hasOne(EventoCalificacion, {
            as: 'eventoCalificacion',
            foreignKey: 'id_evento',
            sourceKey: 'id_evento'
        });
    }
    if (!Calificacion.associations.cliente) {
        Calificacion.belongsTo(Cliente, { as: 'cliente', foreignKey: 'id_cliente', targetKey: 'id_usuario' });
        Calificacion.belongsTo(Propiedad, { as: 'propiedad', foreignKey: 'id_propiedad', targetKey: 'id_propiedad' });
        Calificacion.belongsTo(Evento, { as: 'evento', foreignKey: 'id_evento', targetKey: 'id_evento' });
        Calificacion.hasOne(PropiedadCalificacion, {
            as: 'propiedadCalificacion',
            foreignKey: 'id_calificacion',
            sourceKey: 'id_calificacion'
        });
        Calificacion.hasOne(EventoCalificacion, {
            as: 'eventoCalificacion',
            foreignKey: 'id_calificacion',
            sourceKey: 'id_calificacion'
        });
    }

    ClientePropiedad.belongsTo(Cliente, { as: 'cliente', foreignKey: 'id_usuario', targetKey: 'id_usuario' });
    ClientePropiedad.belongsTo(Propiedad, { as: 'propiedad', foreignKey: 'id_propiedad', targetKey: 'id_propiedad' });
    PropiedadEvento.belongsTo(Propiedad, { as: 'propiedad', foreignKey: 'id_propiedad', targetKey: 'id_propiedad' });
    PropiedadEvento.belongsTo(Evento, { as: 'evento', foreignKey: 'id_evento', targetKey: 'id_evento' });
    PropiedadCalificacion.belongsTo(Propiedad, { as: 'propiedad', foreignKey: 'id_propiedad', targetKey: 'id_propiedad' });
    PropiedadCalificacion.belongsTo(Calificacion, { as: 'calificacion', foreignKey: 'id_calificacion', targetKey: 'id_calificacion' });
    EventoCalificacion.belongsTo(Evento, { as: 'evento', foreignKey: 'id_evento', targetKey: 'id_evento' });
    EventoCalificacion.belongsTo(Calificacion, { as: 'calificacion', foreignKey: 'id_calificacion', targetKey: 'id_calificacion' });

    return {
        Usuario, Cliente, Propietario, Propiedad, Preferencias, Evento,
        Calificacion, ClientePropiedad, PropiedadEvento,
        PropiedadCalificacion, EventoCalificacion
    };
}

module.exports = { initializeModels };
