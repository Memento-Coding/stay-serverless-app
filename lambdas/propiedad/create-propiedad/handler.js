const { getSequelizeInstance } = require('./db');
const definePropiedad = require('./Propiedad');

exports.handler = async (event) => {
    try {
        let body;

        if (event.body) {
            body = typeof event.body === 'string'
                ? JSON.parse(event.body)
                : event.body;
        } else {
            body = event;
        }

        const {
            nombre,
            descripcion,
            direccion,
            nit,
            foto,
            id_propietario
        } = body;

        if (!nombre || !direccion || !id_propietario) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'nombre, direccion e id_propietario son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const nuevaPropiedad = await Propiedad.create({
            nombre,
            descripcion,
            direccion,
            nit,
            foto,
            id_propietario
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Propiedad creada exitosamente',
                propiedad: nuevaPropiedad
            })
        };

    } catch (error) {
        console.error('Error creating propiedad:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'Ya existe una propiedad con ese NIT'
                })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al crear la propiedad',
                message: error.message
            })
        };
    }
};