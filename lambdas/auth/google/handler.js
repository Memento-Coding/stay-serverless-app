const { getSequelizeInstance } = require('./_shared/db');
const { defineUsuario, defineCliente, definePropietario } = require('./_shared/models/authModels');
const { verifyIdToken, InvalidTokenError } = require('./_shared/verify');
const { signAvatarGetUrl } = require('./_shared/s3');

// Env vars requeridas (las inyecta la infra a toda lambda del manifest; AWS_REGION la provee
// el runtime de Lambda): COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, AWS_REGION.
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const CLIENT_ID = process.env.COGNITO_CLIENT_ID;
const REGION = process.env.AWS_REGION;

/** true si foto_perfil es una URL de la foto de una cuenta de Google. */
function esFotoDeGoogle(foto) {
    return /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(String(foto));
}

function resp(statusCode, obj) {
    return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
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
    // Foto pública de Google (claim `picture`), si el User Pool la mapea.
    // Se guarda tal cual en foto_perfil (URL directa, no se firma). Truncada
    // a 500 chars por la restricción de la columna.
    // Google la entrega a 96px (sufijo `=s96-c`); se pide a 256px para el perfil.
    const picture = (typeof claims.picture === 'string' && claims.picture.trim() !== '')
        ? claims.picture.trim().replace(/=s\d+(-c)?$/, '=s256-c').slice(0, 500)
        : null;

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
            let cambios = false;
            if (!usuario.cognito_sub && sub) {
                usuario.cognito_sub = sub;
                cambios = true;
            }
            // Sincroniza la foto de Google si la cuenta no tiene foto o la que
            // tiene también viene de Google (puede haber cambiado). Un avatar
            // subido por el usuario (key de S3) nunca se sobrescribe.
            if (picture && picture !== usuario.foto_perfil
                && (!usuario.foto_perfil || esFotoDeGoogle(usuario.foto_perfil))) {
                usuario.foto_perfil = picture;
                cambios = true;
            }
            if (cambios) {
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
                    rol,
                    // Una foto subida por el usuario no se toca; solo se devuelve resuelta.
                    foto_perfil: await signAvatarGetUrl(usuario.foto_perfil)
                }
            });
        }

        // --- ALTA: cuenta nueva. Se crea SOLO la fila usuario (sin fila hija => rol null).
        // La selección de rol se materializa después vía POST /auth/rol. ---
        const t = await sequelize.transaction();
        try {
            const nuevo = await Usuario.create({
                nombre,
                correo_electronico: correo,
                contrasena: 'COGNITO', // la contraseña real la gestiona Cognito
                edad: null,
                cognito_sub: sub,
                // Al alta con Google aprovechamos su foto pública como avatar inicial.
                foto_perfil: picture
            }, { transaction: t });

            await t.commit();

            return resp(200, {
                mensaje: 'Cuenta creada exitosamente',
                // El front ya posee los tokens de Cognito; no se devuelven aquí.
                tokens: null,
                usuario: {
                    id_usuario: nuevo.id_usuario,
                    nombre: nuevo.nombre,
                    correo_electronico: nuevo.correo_electronico,
                    rol: null,
                    foto_perfil: await signAvatarGetUrl(nuevo.foto_perfil)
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
