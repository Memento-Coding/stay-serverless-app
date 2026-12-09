const { getSequelizeInstance } = require('./_shared/db');
const { defineUsuario, defineCliente, definePropietario } = require('./_shared/models/authModels');
const { subDesdeEvento } = require('./_shared/verify');

function resp(statusCode, obj) {
    return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}

// Normaliza el rol. A diferencia de register/google, aquí el rol es REQUERIDO:
// ausencia/null/no-string/'' => null (inválido), SIN default a 'Usuario'.
function normalizeRol(input) {
    if (input === undefined || input === null) return null;
    if (typeof input !== 'string') return null;
    const v = input.trim().toLowerCase();
    if (v === '') return null;
    if (v === 'usuario' || v === 'user') return 'Usuario';
    if (v === 'propietario' || v === 'owner') return 'Propietario';
    return null;
}

// Trata vacío/solo-espacios como no provisto; devuelve el valor con trim o null.
function cleanId(value) {
    if (typeof value !== 'string') return null;
    const v = value.trim();
    return v === '' ? null : v;
}

exports.handler = async (event) => {
    // Solo el propio usuario autenticado puede asignarse un rol y registrar sus
    // documentos (cédula y NIT).
    let tokenSub;
    try {
        tokenSub = await subDesdeEvento(event);
    } catch (e) {
        return resp(401, { error: 'No autorizado', message: e.message });
    }

    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return resp(400, { error: 'El cuerpo de la petición no es JSON válido' });
    }

    // --- Validación de rol (requerido) ---
    const rol = normalizeRol(body.rol ?? body.role);
    if (!rol) {
        return resp(400, { error: "El rol es requerido y debe ser 'Usuario'/'user' o 'Propietario'/'owner'" });
    }

    // --- Validación de identificador (al menos uno) ---
    const cognitoSub = cleanId(body.cognito_sub);
    const correo = cleanId(body.correo_electronico);
    if (!cognitoSub && !correo) {
        return resp(400, { error: 'Debe enviar cognito_sub o correo_electronico' });
    }

    // --- Conexión a BD ---
    let sequelize;
    try {
        sequelize = await getSequelizeInstance();
    } catch (e) {
        return resp(500, { error: 'No se pudo conectar a la base de datos', message: e.message });
    }

    const Usuario = defineUsuario(sequelize);
    const Cliente = defineCliente(sequelize);
    const Propietario = definePropietario(sequelize);

    try {
        // 1. Resolver usuario: cognito_sub (prioridad), luego correo en minúsculas.
        let usuario = null;
        if (cognitoSub) {
            usuario = await Usuario.findOne({ where: { cognito_sub: cognitoSub, eliminado: false } });
        }
        if (!usuario && correo) {
            usuario = await Usuario.findOne({ where: { correo_electronico: correo.toLowerCase(), eliminado: false } });
        }
        if (!usuario) {
            return resp(404, { error: 'Usuario no encontrado' });
        }
        if (usuario.cognito_sub !== tokenSub) {
            return resp(403, { error: 'No tiene permiso sobre este usuario' });
        }

        const idUsuario = usuario.id_usuario;

        // 2. Idempotencia: si ya tiene fila hija, devolver el estado actual sin crear.
        const prop = await Propietario.findByPk(idUsuario);
        if (prop) {
            return resp(200, {
                id_usuario: idUsuario,
                rol: 'Propietario',
                ya_asignado: true,
                foto_nit: prop.foto_nit,
                foto_cedula: prop.foto_cedula
            });
        }
        const cli = await Cliente.findByPk(idUsuario);
        if (cli) {
            return resp(200, { id_usuario: idUsuario, rol: 'Usuario', ya_asignado: true });
        }

        // 3. Ramificar por rol.
        if (rol === 'Usuario') {
            // Las fotos se descartan sin inspeccionar.
            const t = await sequelize.transaction();
            try {
                await Cliente.create({ id_usuario: idUsuario, suscrito: false }, { transaction: t });
                await t.commit();
                return resp(201, { id_usuario: idUsuario, rol: 'Usuario' });
            } catch (error) {
                await t.rollback();
                // FIX DE CONCURRENCIA: carrera concurrente => re-consultar y responder idempotente.
                if (error.name === 'SequelizeUniqueConstraintError') {
                    await Cliente.findByPk(idUsuario);
                    return resp(200, { id_usuario: idUsuario, rol: 'Usuario', ya_asignado: true });
                }
                console.error('Error creando fila cliente:', error);
                return resp(500, { error: 'Error interno al asignar el rol', message: error.message });
            }
        }

        // rol === 'Propietario'
        // Validar fotos ANTES de abrir la transacción.
        let nit;
        let cedula;
        if (body.foto_nit !== undefined && body.foto_nit !== null) {
            if (typeof body.foto_nit !== 'string' || body.foto_nit.trim() === '') {
                return resp(400, { error: 'foto_nit debe ser una cadena no vacía' });
            }
            if (body.foto_nit.trim().length > 500) {
                return resp(400, { error: 'foto_nit no puede superar los 500 caracteres' });
            }
            nit = body.foto_nit.trim();
        }
        if (body.foto_cedula !== undefined && body.foto_cedula !== null) {
            if (typeof body.foto_cedula !== 'string' || body.foto_cedula.trim() === '') {
                return resp(400, { error: 'foto_cedula debe ser una cadena no vacía' });
            }
            if (body.foto_cedula.trim().length > 500) {
                return resp(400, { error: 'foto_cedula no puede superar los 500 caracteres' });
            }
            cedula = body.foto_cedula.trim();
        }
        // Las rutas de los documentos deben estar en la carpeta del propio usuario.
        const prefijo = `propietarios/${tokenSub}/`;
        if ((nit && !nit.startsWith(prefijo)) || (cedula && !cedula.startsWith(prefijo))) {
            return resp(403, { error: 'El documento no pertenece a este usuario' });
        }

        const t = await sequelize.transaction();
        try {
            const data = { id_usuario: idUsuario };
            if (nit !== undefined) data.foto_nit = nit;
            if (cedula !== undefined) data.foto_cedula = cedula;
            await Propietario.create(data, { transaction: t });
            await t.commit();
            return resp(201, {
                id_usuario: idUsuario,
                rol: 'Propietario',
                foto_nit: nit ?? null,
                foto_cedula: cedula ?? null
            });
        } catch (error) {
            await t.rollback();
            // FIX DE CONCURRENCIA: carrera concurrente => re-consultar la fila existente.
            if (error.name === 'SequelizeUniqueConstraintError') {
                const existente = await Propietario.findByPk(idUsuario);
                return resp(200, {
                    id_usuario: idUsuario,
                    rol: 'Propietario',
                    ya_asignado: true,
                    foto_nit: existente ? existente.foto_nit : null,
                    foto_cedula: existente ? existente.foto_cedula : null
                });
            }
            console.error('Error creando fila propietario:', error);
            return resp(500, { error: 'Error interno al asignar el rol', message: error.message });
        }
    } catch (error) {
        console.error('Error asignando rol:', error);
        return resp(500, { error: 'Error interno al asignar el rol', message: error.message });
    }
};
