const db = require('./db');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.handler = async (event) => {
    console.log("Event received::", JSON.stringify(event));

    const id_calificacion = (event.pathParameters && event.pathParameters.id_calificacion) || 
                           (event.queryStringParameters && event.queryStringParameters.id_calificacion) || 
                           (event.id_calificacion) ||
                           (event.id);

    if (!id_calificacion) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: "El parámetro id_calificacion es requerido" })
        };
    }

    if (!uuidRegex.test(id_calificacion)) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: "El id_calificacion debe ser un UUID válido" })
        };
    }

    try {
        const prisma = await db.getPrismaClient();

        const result = await prisma.calificacion.findFirst({
            where: {
                id_calificacion: id_calificacion,
                eliminado: false
            }
        });

        if (!result) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: "Calificación no encontrada" })
            };
        }

        return {
            statusCode: 200,
            body: JSON.stringify(result)
        };
    } catch (error) {
        console.error("Error al obtener calificación con Prisma:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: "Error interno del servidor al obtener la calificación",
                message: error.message
            })
        };
    }
};
