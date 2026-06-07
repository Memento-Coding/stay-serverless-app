const { Sequelize } = require('sequelize');
const http = require('http');

let sequelizeInstance = null;

async function getSecretFromExtension() {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 2773,
            path: '/secretsmanager/get?secretId=dev/stay/postgresql',
            headers: {
                'X-Aws-Parameters-Secrets-Token': process.env.AWS_SESSION_TOKEN
            }
        };

        http.get(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                if (res.statusCode !== 200) {
                    reject(new Error(`Failed to retrieve secret, status code: ${res.statusCode}, data: ${data}`));
                    return;
                }
                try {
                    const parsed = JSON.parse(data);
                    const secretString = parsed.SecretString;
                    resolve(JSON.parse(secretString));
                } catch (err) {
                    reject(err);
                }
            });
        }).on('error', reject);
    });
}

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

    return await getSecretFromExtension();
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
            dbConfig.databaseName;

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