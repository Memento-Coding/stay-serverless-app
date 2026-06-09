const { PrismaClient } = require('./prisma-client');
const {
    SecretsManagerClient,
    GetSecretValueCommand
} = require('@aws-sdk/client-secrets-manager');

let prismaInstance = null;

async function getSecret() {
    // Fallback para desarrollo local
    if (!process.env.AWS_EXECUTION_ENV) {
        console.warn('Running locally. Using environment variables.');

        return {
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 5432,
            database: process.env.DB_NAME || 'stay',
            user: process.env.DB_USER || 'postgres',
            password: process.env.DB_PASSWORD || 'postgres'
        };
    }

    const client = new SecretsManagerClient({
        region: process.env.AWS_REGION || 'us-east-1'
    });

    const response = await client.send(
        new GetSecretValueCommand({
            SecretId: 'dev/stay/postgresql'
        })
    );

    if (!response.SecretString) {
        throw new Error('SecretString not found');
    }

    return JSON.parse(response.SecretString);
}

async function getPrismaClient() {
    if (prismaInstance) {
        return prismaInstance;
    }

    try {
        const dbConfig = await getSecret();

        const host = dbConfig.host || dbConfig.hostname;
        const port = dbConfig.port || 5432;
        const database =
            dbConfig.database ||
            dbConfig.dbname ||
            dbConfig.databaseName ||
            dbConfig.dbInstanceIdentifier;

        const user =
            dbConfig.user ||
            dbConfig.username;

        const password = dbConfig.password || '';

        const userEscaped = encodeURIComponent(user);
        const passwordEscaped = encodeURIComponent(password);

        const sslMode =
            process.env.DB_SSL === 'false'
                ? 'disable'
                : 'require';

        const dbUrl =
            `postgresql://${userEscaped}:${passwordEscaped}` +
            `@${host}:${port}/${database}?sslmode=${sslMode}`;

        console.log(`Connecting to database ${host}:${port}/${database}`);

        prismaInstance = new PrismaClient({
            datasources: {
                db: {
                    url: dbUrl
                }
            }
        });

        await prismaInstance.$connect();

        console.log('Prisma connected successfully');

        return prismaInstance;
    } catch (error) {
        console.error('Error initializing Prisma client:', error);
        throw error;
    }
}

module.exports = {
    getPrismaClient
};