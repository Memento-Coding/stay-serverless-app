const { getSequelizeInstance } = require('./db');
const { defineUsuario, defineCliente, definePropietario } = require('./models');
const { verifyIdToken, InvalidTokenError } = require('./verify');

// Env vars requeridas (las inyecta la infra a toda lambda del manifest; AWS_REGION la provee
// el runtime de Lambda): COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, AWS_REGION.
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const CLIENT_ID = process.env.COGNITO_CLIENT_ID;
const REGION = process.env.AWS_REGION;

function resp(statusCode, obj) {
    return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}

// Normaliza el rol recibido a los valores canónicos 'Usuario'/'Propietario'.
// Acepta alias case-insensitive: 'usuario'/'user' => 'Usuario', 'propietario'/'owner' => 'Propietario'.
// Devuelve 'Usuario' por defecto cuando no se envía rol y null si el valor no es mapeable.
function normalizeRol(input) {
    if (input === undefined || input === null) return 'Usuario';
    if (typeof input !== 'string') return null;
    const v = input.trim().toLowerCase();
    if (v === '') return 'Usuario';
    if (v === 'usuario' || v === 'user') return 'Usuario';
    if (v === 'propietario' || v === 'owner') return 'Propietario';
    return null;
}

exports.handler = async (event) => {
    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return resp(400, { error: 'El cuerpo de la petición no es JSON válido' });
    }

    const { idToken } = body;
    if (!idToken || typeof idToken !== 'string' || idToken.trim() === '') {
        return resp(400, { error: 'El campo idToken es requerido' });
    }

    // --- 1. Verificar el idToken contra el JWKS del User Pool (firma + claims) ---
    let claims;
    try {
        claims = await verifyIdToken(idToken, {
            region: REGION,
            userPoolId: USER_POOL_ID,
            clientId: CLIENT_ID
        });
    } catch (error) {
        if (error instanceof InvalidTokenError || error.name === 'InvalidTokenError') {
            return resp(401, { error: 'El idToken no es válido o ha expirado' });
        }
        console.error('Error inesperado verificando el idToken:', error);
        return resp(500, { error: 'Error al verificar la identidad', message: error.message });
    }

    const sub = claims.sub;
    const correo = (claims.email || '').trim().toLowerCase();
    const nombre = claims.name || correo;

    // --- 2. Resolver el perfil en RDS ---
    let sequelize;
    try {
        sequelize = await getSequelizeInstance();
    } catch (e) {
        console.error('No se pudo conectar a la base de datos:', e.message);
        return resp(500, { error: 'No se pudo conectar a la base de datos', message: e.message });
    }

    const Usuario = defineUsuario(sequelize);
    const Cliente = defineCliente(sequelize);
    const Propietario = definePropietario(sequelize);

    try {
        // Buscar por cognito_sub y, si no, por correo_electronico (eliminado:false).
        let usuario = null;
        if (sub) {
            usuario = await Usuario.findOne({ where: { cognito_sub: sub, eliminado: false } });
        }
        if (!usuario && correo) {
            usuario = await Usuario.findOne({ where: { correo_electronico: correo, eliminado: false } });
        }

        if (usuario) {
            // --- LOGIN: cuenta existente. NO se sobrescribe el rol ni se usa body.rol. ---
            // Enlazar cognito_sub si la fila aún no lo tiene, sin tocar el rol.
            if (!usuario.cognito_sub && sub) {
                usuario.cognito_sub = sub;
                await usuario.save();
            }

            // El rol se deriva por herencia de tablas: propietario => 'Propietario',
            // si no cliente => 'Usuario', ninguno => null.
            const prop = await Propietario.findByPk(usuario.id_usuario);
            const cli = prop ? null : await Cliente.findByPk(usuario.id_usuario);
            const rol = prop ? 'Propietario' : (cli ? 'Usuario' : null);

            return resp(200, {
                mensaje: 'Inicio de sesión exitoso',
                // El front ya posee los tokens de Cognito (flujo Hosted UI + PKCE); esta
                // lambda solo resuelve el perfil/rol en RDS, por eso tokens es null.
                tokens: null,
                usuario: {
                    id_usuario: usuario.id_usuario,
                    nombre: usuario.nombre,
                    correo_electronico: usuario.correo_electronico,
                    rol
                }
            });
        }

        // --- ALTA: cuenta nueva. Se usa el rol enviado por el front (default 'Usuario'). ---
        const rolNombre = normalizeRol(body.rol ?? body.role);
        if (rolNombre === null) {
            return resp(400, { error: "El rol debe ser 'Usuario'/'user' o 'Propietario'/'owner'" });
        }

        const t = await sequelize.transaction();
        try {
            const nuevo = await Usuario.create({
                nombre,
                correo_electronico: correo,
                contrasena: 'COGNITO', // la contraseña real la gestiona Cognito
                edad: null,
                cognito_sub: sub
            }, { transaction: t });

            // Fila hija según el rol (herencia de tablas; no existe tabla/columna de rol).
            if (rolNombre === 'Propietario') {
                await Propietario.create({ id_usuario: nuevo.id_usuario }, { transaction: t });
            } else {
                await Cliente.create({ id_usuario: nuevo.id_usuario, suscrito: false }, { transaction: t });
            }

            await t.commit();

            return resp(200, {
                mensaje: 'Cuenta creada exitosamente',
                // El front ya posee los tokens de Cognito; no se devuelven aquí.
                tokens: null,
                usuario: {
                    id_usuario: nuevo.id_usuario,
                    nombre: nuevo.nombre,
                    correo_electronico: nuevo.correo_electronico,
                    rol: rolNombre
                }
            });
        } catch (error) {
            await t.rollback();
            console.error('Error creando el perfil en RDS:', error);
            return resp(500, { error: 'Error interno al crear la cuenta', message: error.message });
        }
    } catch (error) {
        console.error('Error resolviendo el perfil en RDS:', error);
        return resp(500, { error: 'Error interno al resolver el perfil', message: error.message });
    }
};
