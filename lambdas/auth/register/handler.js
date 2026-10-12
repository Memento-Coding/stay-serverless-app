const {
    CognitoIdentityProviderClient,
    AdminCreateUserCommand,
    AdminSetUserPasswordCommand,
    AdminDeleteUserCommand
} = require('@aws-sdk/client-cognito-identity-provider');
const { getSequelizeInstance } = require('./db');
const {
    defineUsuario,
    defineCliente,
    definePropietario
} = require('./models');

const cognito = new CognitoIdentityProviderClient({ region: process.env.AWS_REGION });
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;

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

    const { nombre, correo_electronico, contrasena, edad } = body;
    const rolInput = body.rol ?? body.role;
    const { suscrito, foto_nit, foto_cedula } = body;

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

    const rolNombre = normalizeRol(rolInput);
    if (rolNombre === null) {
        return resp(400, { error: "El rol debe ser 'Usuario'/'user' o 'Propietario'/'owner'" });
    }

    // --- Validación de campos extra según el rol (antes de tocar Cognito) ---
    if (rolNombre === 'Usuario') {
        if (suscrito !== undefined && typeof suscrito !== 'boolean') {
            return resp(400, { error: 'El campo suscrito debe ser booleano' });
        }
    } else {
        // Propietario: validar foto_nit / foto_cedula (igual que create-propietario)
        if (foto_nit !== undefined && foto_nit !== null) {
            if (typeof foto_nit !== 'string' || foto_nit.trim() === '') {
                return resp(400, { error: 'El campo foto_nit debe ser una cadena no vacía o null' });
            }
            if (foto_nit.length > 500) {
                return resp(400, { error: 'La foto_nit no puede superar los 500 caracteres' });
            }
        }
        if (foto_cedula !== undefined && foto_cedula !== null) {
            if (typeof foto_cedula !== 'string' || foto_cedula.trim() === '') {
                return resp(400, { error: 'El campo foto_cedula debe ser una cadena no vacía o null' });
            }
            if (foto_cedula.length > 500) {
                return resp(400, { error: 'La foto de cedula no puede superar los 500 caracteres' });
            }
        }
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

    const Usuario = defineUsuario(sequelize);
    const Cliente = defineCliente(sequelize);
    const Propietario = definePropietario(sequelize);

    const t = await sequelize.transaction();
    try {
        const nuevo = await Usuario.create({
            nombre: nombre.trim(),
            correo_electronico: correo,
            contrasena: 'COGNITO', // la contraseña real la gestiona Cognito
            edad: edad ?? null,
            cognito_sub: cognitoSub
        }, { transaction: t });

        // El rol se determina por herencia de tablas: fila en propietario => 'Propietario',
        // fila en cliente => 'Usuario'. No existe tabla/columna de rol.
        if (rolNombre === 'Propietario') {
            await Propietario.create({
                id_usuario: nuevo.id_usuario,
                ...(foto_nit !== undefined ? { foto_nit: foto_nit === null ? null : foto_nit.trim() } : {}),
                ...(foto_cedula !== undefined ? { foto_cedula: foto_cedula === null ? null : foto_cedula.trim() } : {})
            }, { transaction: t });
        } else {
            await Cliente.create({
                id_usuario: nuevo.id_usuario,
                ...(suscrito !== undefined ? { suscrito } : {})
            }, { transaction: t });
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
