// Cliente de Amazon Bedrock para generar embeddings de propiedades.
//
// Patron "categorias_store": copia controlada por carpeta. Cada lambda es
// autocontenida y no comparte modulos, por eso este archivo se copia tal cual
// en create-propiedad y update-propiedad.
//
// El modelo y los parametros DEBEN coincidir con los de la ingesta Python
// (infra-stay/src/lambdas/ingesta/bedrock_client.py): amazon.titan-embed-text-v2:0,
// dimensions=1024, normalize=true. Asi los embeddings de propiedades viven en el
// mismo espacio vectorial que el resto de negocios en la tabla negocio_vector.
const {
    BedrockRuntimeClient,
    InvokeModelCommand
} = require('@aws-sdk/client-bedrock-runtime');

// Titan Text Embeddings v2 -> vectores de 1024 dimensiones.
const EMBED_MODEL_ID = 'amazon.titan-embed-text-v2:0';
const EMBED_DIMENSION = 1024;

let bedrockClient = null;

function getClient() {
    if (!bedrockClient) {
        // RDS y Bedrock viven en us-east-2 (ver context del task).
        bedrockClient = new BedrockRuntimeClient({
            region: process.env.AWS_REGION || 'us-east-2'
        });
    }
    return bedrockClient;
}

/**
 * Genera el embedding de un texto usando Titan v2.
 * @param {string} texto Contenido representativo de la propiedad (nombre + descripcion).
 * @returns {Promise<number[]>} Vector de 1024 dimensiones.
 */
async function generarEmbedding(texto) {
    if (!texto || !texto.trim()) {
        throw new Error('El texto para embedding no puede estar vacio');
    }

    const command = new InvokeModelCommand({
        modelId: EMBED_MODEL_ID,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({
            inputText: texto,
            dimensions: EMBED_DIMENSION,
            normalize: true
        })
    });

    const respuesta = await getClient().send(command);
    const payload = JSON.parse(Buffer.from(respuesta.body).toString('utf-8'));
    return payload.embedding;
}

/**
 * Convierte una lista de floats al literal de pgvector: '[0.1,0.2,...]'.
 * @param {number[]} vec
 * @returns {string}
 */
function vectorLiteral(vec) {
    return '[' + vec.map((x) => Number(x)).join(',') + ']';
}

module.exports = {
    generarEmbedding,
    vectorLiteral,
    EMBED_MODEL_ID,
    EMBED_DIMENSION
};
