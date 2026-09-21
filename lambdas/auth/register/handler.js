const {
    CognitoIdentityProviderClient,
    AdminCreateUserCommand,
    AdminSetUserPasswordCommand,
    AdminDeleteUserCommand
} = require('@aws-sdk/client-cognito-identity-provider');
const { getSequelizeInstance } = require('./db');
const {
    defineRol,
    defineUsuario,
    defineCliente,
    definePropietario
} = require('./models');

const cognito = new CognitoIdentityProviderClient({ region: process.env.AWS_REGION });
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;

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

    const { nombre, correo_electronico, contrasena, edad, rol } = body;

    // --- Validaciones ---
    if (!nombre || nombre.trim() === '') return resp(400, { error: 'El campo nombre es requerido' });
    if (nombre.length > 100) return resp(400, { error: 'El nombre no puede superar los 100 caracteres' });
    if (!correo_electronico || correo_electronico.trim() === '') return resp(400, { error: 'El campo correo_electronico es requerido' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo_electronico)) return resp(400, { error: 'El correo electrónico no es válido' });
    // Política de contraseña de Cognito: min 8, mayúscula, minúscula, número.
    if (!contrasena || contrasena.length < 8) return resp(400, { error: 'La contraseña debe tener al menos 8 caracteres' });
    if (!/[A-Z]/.test(contrasena) || !/[a-z]/.test(contrasena) || !/[0-9]/.test(contrasena)) {
        return resp(400, { error: 'La contraseña debe incluir mayúscula, minúscula y número' });
    }
    if (edad !== undefined && edad !== null && (!Number.isInteger(edad) || edad < 0)) {
        return resp(400, { error: 'La edad debe ser un número entero mayor o igual a 0' });
    }

    const rolNombre = (rol || 'Usuario').trim();
    if (!['Usuario', 'Propietario'].includes(rolNombre)) {
        return resp(400, { error: "El rol debe ser 'Usuario' o 'Propietario'" });
    }

    const correo = correo_electronico.trim().toLowerCase();
    let cognitoSub = null;

    // --- 1. Crear el usuario en Cognito (sin enviar email, confirmado) ---
    try {
        const created = await cognito.send(new AdminCreateUserCommand({
            UserPoolId: USER_POOL_ID,
            Username: correo,
            MessageAction: 'SUPPRESS', // no enviar email de invitación
            UserAttributes: [
                { Name: 'email', Value: correo },
                { Name: 'email_verified', Value: 'true' },
                { Name: 'name', Value: nombre.trim() }
            ]
        }));
        cognitoSub = created.User?.Attributes?.find(a => a.Name === 'sub')?.Value || null;

        // Fijar la contraseña como permanente (deja al usuario confirmado y listo para login)
        await cognito.send(new AdminSetUserPasswordCommand({
            UserPoolId: USER_POOL_ID,
            Username: correo,
            Password: contrasena,
            Permanent: true
        }));
    } catch (error) {
        console.error('Error creando usuario en Cognito:', error);
        if (error.name === 'UsernameExistsException') {
            return resp(409, { error: 'Ya existe un usuario con ese correo electrónico' });
        }
        if (error.name === 'InvalidPasswordException') {
            return resp(400, { error: 'La contraseña no cumple la política de seguridad' });
        }
        return resp(500, { error: 'Error al registrar en el proveedor de identidad', message: error.message });
    }

    // --- 2. Crear el perfil de negocio en RDS ---
    let sequelize;
    try {
        sequelize = await getSequelizeInstance();
    } catch (e) {
        // Rollback en Cognito si la BD no responde
        await safeDeleteCognito(correo);
        return resp(500, { error: 'No se pudo conectar a la base de datos', message: e.message });
    }

    const Rol = defineRol(sequelize);
    const Usuario = defineUsuario(sequelize);
    const Cliente = defineCliente(sequelize);
    const Propietario = definePropietario(sequelize);

    const t = await sequelize.transaction();
    try {
        const rolRow = await Rol.findOne({ where: { nombre: rolNombre }, transaction: t });
        if (!rolRow) {
            await t.rollback();
            await safeDeleteCognito(correo);
            return resp(400, { error: `El rol '${rolNombre}' no existe en la base de datos` });
        }

        const nuevo = await Usuario.create({
            nombre: nombre.trim(),
            correo_electronico: correo,
            contrasena: 'COGNITO', // la contraseña real la gestiona Cognito
            edad: edad ?? null,
            id_rol: rolRow.id_rol,
            cognito_sub: cognitoSub
        }, { transaction: t });

        if (rolNombre === 'Propietario') {
            await Propietario.create({ id_usuario: nuevo.id_usuario }, { transaction: t });
        } else {
            await Cliente.create({ id_usuario: nuevo.id_usuario, suscrito: false }, { transaction: t });
        }

        await t.commit();

        return resp(201, {
            id_usuario: nuevo.id_usuario,
            nombre: nuevo.nombre,
            correo_electronico: nuevo.correo_electronico,
            rol: rolNombre,
            cognito_sub: cognitoSub
        });
    } catch (error) {
        await t.rollback();
        await safeDeleteCognito(correo);
        console.error('Error creando perfil en RDS:', error);
        if (error.name === 'SequelizeUniqueConstraintError') {
            return resp(409, { error: 'Ya existe un usuario con ese correo electrónico' });
        }
        return resp(500, { error: 'Error interno al registrar el perfil', message: error.message });
    }
};

// Borra el usuario de Cognito si falla la creación del perfil (consistencia).
async function safeDeleteCognito(username) {
    try {
        await cognito.send(new AdminDeleteUserCommand({ UserPoolId: USER_POOL_ID, Username: username }));
    } catch (e) {
        console.error('No se pudo revertir el usuario en Cognito:', e.message);
    }
}
