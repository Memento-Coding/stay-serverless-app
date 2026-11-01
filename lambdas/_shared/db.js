const { Sequelize } = require('sequelize');
const {
    SecretsManagerClient,
    GetSecretValueCommand
} = require('@aws-sdk/client-secrets-manager');
const { initializeModels } = require('./models');

let sequelizeInstance = null;

async function getSecret() {
    // Fallback para desarrollo local
    if (!process.env.AWS_EXECUTION_ENV) {
        console.warn('Running locally. Using environment variables.');

        return {
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 5432,
            database: process.env.DB_NAME || 'stay',
            username: process.env.DB_USER || process.env.DB_USERNAME || 'postgres',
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

async function getSequelizeInstance() {
    if (sequelizeInstance) {
        return sequelizeInstance;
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

        const username =
            dbConfig.user ||
            dbConfig.username;

        const password = dbConfig.password || '';

        console.log(`Connecting to database ${host}:${port}/${database} using Sequelize`);

        const dialectOptions = {};
        if (process.env.DB_SSL !== 'false') {
            dialectOptions.ssl = {
                require: true,
                rejectUnauthorized: false
            };
        }

        sequelizeInstance = new Sequelize(database, username, password, {
            host: host,
            port: port,
            dialect: 'postgres',
            logging: false,
            dialectOptions: dialectOptions
        });

        // Autenticar la conexión para asegurar que es exitosa
        await sequelizeInstance.authenticate();
        initializeModels(sequelizeInstance);
        console.log('Sequelize connected successfully');

        return sequelizeInstance;
    } catch (error) {
        console.error('Error initializing Sequelize client:', error);
        throw error;
    }
}

module.exports = {
    getSequelizeInstance
};
