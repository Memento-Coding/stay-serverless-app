// Comprueba que la petición viene del dueño del recurso.
//
// La app envía "Authorization: Bearer <accessToken>" de Cognito. Se verifica el
// token (firma, emisor, client_id y vencimiento) y se compara su `sub` con el
// `cognito_sub` del usuario dueño del recurso (`id_usuario`). Se usa en los
// endpoints que manejan la cédula y el NIT de los propietarios.

const { subDesdeEvento } = require('./verify');

function resp(statusCode, obj) {
    return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}

/**
 * Si el token es válido y pertenece al usuario `idUsuario`, devuelve { sub }.
 * Si no, devuelve { denegado }: la respuesta HTTP de error (401 o 403) lista
 * para retornar.
 * @param {object} event evento de API Gateway.
 * @param {string} idUsuario id_usuario del dueño del recurso.
 * @param {object} Usuario modelo Sequelize de la tabla usuario.
 * @param {object} [opts] opciones para verify (inyectables en pruebas).
 */
async function exigirDueno(event, idUsuario, Usuario, opts = {}) {
    let sub;
    try {
        sub = await subDesdeEvento(event, opts);
    } catch (e) {
        return { denegado: resp(401, { error: 'No autorizado', message: e.message }) };
    }
    const usuario = await Usuario.findOne({ where: { id_usuario: idUsuario, eliminado: false } });
    if (!usuario || !usuario.cognito_sub || usuario.cognito_sub !== sub) {
        return { denegado: resp(403, { error: 'No tiene permiso sobre este recurso' }) };
    }
    return { sub };
}

module.exports = { exigirDueno };
