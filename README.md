# stay-serverless-app

Funciones Lambda del backend de Stay (Node.js 20, Sequelize + PostgreSQL, desplegadas tras API Gateway).

## Calidad del código (SonarCloud)

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=Memento-Coding_stay-serverless-app&metric=alert_status)](https://sonarcloud.io/project/overview?id=Memento-Coding_stay-serverless-app)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=Memento-Coding_stay-serverless-app&metric=coverage)](https://sonarcloud.io/component_measures?id=Memento-Coding_stay-serverless-app&metric=coverage)
[![Duplicated Lines (%)](https://sonarcloud.io/api/project_badges/measure?project=Memento-Coding_stay-serverless-app&metric=duplicated_lines_density)](https://sonarcloud.io/component_measures?id=Memento-Coding_stay-serverless-app&metric=duplicated_lines_density)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=Memento-Coding_stay-serverless-app&metric=sqale_rating)](https://sonarcloud.io/project/overview?id=Memento-Coding_stay-serverless-app)
[![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=Memento-Coding_stay-serverless-app&metric=reliability_rating)](https://sonarcloud.io/project/overview?id=Memento-Coding_stay-serverless-app)

Tablero completo: **https://sonarcloud.io/project/overview?id=Memento-Coding_stay-serverless-app**

> Las cifras de cobertura, duplicación y Quality Gate que se citen en el documento del proyecto deben tomarse del tablero de SonarCloud (fuente única de verdad), indicando la fecha del análisis.

## Estructura

Cada Lambda vive en `lambdas/<módulo>/<función>/` con su `handler.js` y `config.json` (ruta y método HTTP). Los modelos Sequelize y utilidades compartidas están centralizados en `lambdas/_shared/` y el empaquetado los copia dentro de cada artefacto.

Las relaciones se inicializan en `lambdas/_shared/models/index.js` al abrir la
conexión. `Cliente`-`Propiedad` y `Propiedad`-`Evento` son relaciones
muchos-a-muchos y usan sus tablas puente con claves primarias compuestas.
Después de aplicar cambios de esquema, ejecutar también las migraciones en
`migrations/` en orden.

## Pruebas y cobertura

```bash
npm install
npm test              # ejecuta la suite Jest
npm run test:coverage # genera el reporte de cobertura en coverage/
```

El pipeline de CI (`.github/workflows/build.yml`) ejecuta las pruebas con cobertura, publica el reporte como artifact de la corrida y envía el análisis a SonarCloud.

## Despliegue

El empaquetado y la subida de artefactos se realizan con `build-and-upload.sh` (local) o `buildspec.yml` (CodeBuild). La infraestructura (funciones Lambda y rutas de API Gateway) se gestiona con Terraform en el repositorio de infraestructura, a partir de `lambdas-manifest.json`.
