const { Sequelize } = require('sequelize');
const http = require('http');

let sequelizeInstance = null;

async function getSecret() {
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

    const options = {
        hostname: 'localhost',
        port: 2773,
        path: '/secretsmanager/get?secretId=dev/stay/postgresql',
        headers: {
            'X-Aws-Parameters-Secrets-Token': process.env.AWS_SESSION_TOKEN
        }
    };

    const response = await new Promise((resolve, reject) => {
        http.get(options, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve({ statusCode: res.statusCode, body: data });
                } else {
                    reject(new Error(`Failed to get secret: ${res.statusCode} - ${data}`));
                }
            });
        }).on('error', reject);
    });

    const parsedBody = JSON.parse(response.body);
    if (!parsedBody.SecretString) {
        throw new Error('SecretString not found in response');
    }

    return JSON.parse(parsedBody.SecretString);
}

async function getSequelizeInstance() {
    if (sequelizeInstance) {
        return sequelizeInstance;
    }

    try {
        const dbConfig = await getSecret();

        const host = dbConfig.host || dbConfig.hostname;
        const port = dbConfig.port || 5432;
        const database = dbConfig.database || dbConfig.dbname || dbConfig.databaseName;
        const username = dbConfig.user || dbConfig.username;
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

        await sequelizeInstance.authenticate();
        console.log('Sequelize connected successfully');

        return sequelizeInstance;
    } catch (error) {
        console.error('Error initializing Sequelize client:::', error);
        throw error;
    }
}

module.exports = {
    getSequelizeInstance
};
