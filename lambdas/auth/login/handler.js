const {
    CognitoIdentityProviderClient,
    AdminInitiateAuthCommand
} = require('@aws-sdk/client-cognito-identity-provider');
const { getSequelizeInstance } = require('./db');
const { defineRol, defineUsuario } = require('./models');

const cognito = new CognitoIdentityProviderClient({ region: process.env.AWS_REGION });
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const CLIENT_ID = process.env.COGNITO_CLIENT_ID;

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

    const { correo_electronico, contrasena } = body;
    if (!correo_electronico || !contrasena) {
        return resp(400, { error: 'correo_electronico y contrasena son requeridos' });
    }
    const correo = correo_electronico.trim().toLowerCase();

    // --- 1. Autenticar contra Cognito ---
    let tokens;
    try {
        const auth = await cognito.send(new AdminInitiateAuthCommand({
            UserPoolId: USER_POOL_ID,
            ClientId: CLIENT_ID,
            AuthFlow: 'ADMIN_USER_PASSWORD_AUTH',
            AuthParameters: {
                USERNAME: correo,
                PASSWORD: contrasena
            }
        }));
        const r = auth.AuthenticationResult || {};
        tokens = {
            idToken: r.IdToken,
            accessToken: r.AccessToken,
            refreshToken: r.RefreshToken,
            expiresIn: r.ExpiresIn,
            tokenType: r.TokenType
        };
    } catch (error) {
        console.error('Error en autenticación Cognito:', error.name);
        // Mensaje genérico para no revelar si el correo existe.
        if (error.name === 'NotAuthorizedException' || error.name === 'UserNotFoundException') {
            return resp(401, { error: 'Credenciales inválidas' });
        }
        if (error.name === 'UserNotConfirmedException') {
            return resp(403, { error: 'El usuario no está confirmado' });
        }
        return resp(500, { error: 'Error al iniciar sesión', message: error.message });
    }

    // --- 2. Traer el perfil de negocio desde RDS ---
    let perfil = null;
    try {
        const sequelize = await getSequelizeInstance();
        const Rol = defineRol(sequelize);
        const Usuario = defineUsuario(sequelize);
        const usuario = await Usuario.findOne({ where: { correo_electronico: correo, eliminado: false } });
        if (usuario) {
            const rol = await Rol.findByPk(usuario.id_rol);
            perfil = {
                id_usuario: usuario.id_usuario,
                nombre: usuario.nombre,
                correo_electronico: usuario.correo_electronico,
                rol: rol ? rol.nombre : null
            };
        }
    } catch (e) {
        // El login en Cognito fue exitoso; el perfil es complementario.
        console.error('No se pudo cargar el perfil desde RDS:', e.message);
    }

    return resp(200, {
        mensaje: 'Autenticación exitosa',
        tokens,
        usuario: perfil
    });
};
