// Reseñas públicas de una propiedad o un evento, con el nombre corto del
// autor ("Ana M.") para que los turistas vean quién opina sin exponer el
// nombre completo ni el correo. Las más recientes primero.

const CAMPOS = { propiedad: 'id_propiedad', evento: 'id_evento' };

/** "ana maría gómez" -> "Ana G."; vacío -> null. */
function nombreCorto(nombre) {
    const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return null;
    const cap = (s) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1).toLocaleLowerCase('es');
    const inicial = partes.length > 1 ? ` ${partes[partes.length - 1].charAt(0).toLocaleUpperCase('es')}.` : '';
    return cap(partes[0]) + inicial;
}

async function listarResenas(sequelize, tipo, id) {
    const campo = CAMPOS[tipo];
    if (!campo) throw new Error(`tipo de reseña no soportado: ${tipo}`);
    const filas = await sequelize.query(
        `SELECT c.id_calificacion, c.comentario, c.cantidad_estrellas, c.fecha_publicacion,
                c.id_cliente, c.${campo}, u.nombre AS nombre_autor, u.foto_perfil AS foto_autor
           FROM calificacion c
           LEFT JOIN usuario u ON u.id_usuario = c.id_cliente AND u.eliminado = false
          WHERE c.${campo} = :id AND c.eliminado = false
          ORDER BY c.fecha_publicacion DESC, c.id_calificacion DESC`,
        { replacements: { id }, type: 'SELECT' }
    );
    return filas.map(({ nombre_autor, ...r }) => ({ ...r, autor: nombreCorto(nombre_autor) }));
}

module.exports = { listarResenas, nombreCorto };
