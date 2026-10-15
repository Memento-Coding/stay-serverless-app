#!/usr/bin/env bash
# =====================================================================
# Empaqueta TODAS las Lambdas de stay-serverless-app y las sube a S3.
# También genera lambdas-manifest.json con los metadatos (module, lambda,
# path, method, runtime) leídos de cada config.json, para que Terraform
# genere las funciones y las rutas de API Gateway.
#
# Uso:
#   ./build-and-upload.sh <artifacts_bucket> [aws_profile] [region]
# =====================================================================
set -euo pipefail

BUCKET="${1:?Falta el bucket de artefactos}"
AWS_PROFILE="${2:-juanhoyos}"
AWS_REGION="${3:-us-east-2}"
export AWS_PROFILE AWS_REGION

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST="${ROOT}/dist"
MANIFEST="${ROOT}/lambdas-manifest.json"

rm -rf "${DIST}"; mkdir -p "${DIST}"
echo "[" > "${MANIFEST}.tmp"
first=true

# Recorre lambdas/<module>/<lambda>
while IFS= read -r pkg; do
  dir="$(dirname "${pkg}")"
  rel="${dir#"${ROOT}/"}"          # lambdas/<module>/<lambda>
  module="$(echo "${rel}" | cut -d'/' -f2)"
  lambda="$(echo "${rel}" | cut -d'/' -f3)"
  [ -z "${lambda}" ] && continue

  # Omitir Lambdas sin código (handler.js vacío = placeholder no implementado)
  if [ ! -s "${dir}/handler.js" ]; then
    echo ">> ${module}/${lambda}  (OMITIDA: handler.js vacío)"
    continue
  fi

  echo ">> ${module}/${lambda}"

  # Materializar el módulo compartido dentro de la carpeta antes de empaquetar
  cp -R "${ROOT}/lambdas/_shared/." "${dir}/_shared/"

  # Empaquetar
  ( cd "${dir}" && npm install --omit=dev --no-audit --no-fund >/dev/null 2>&1 || true
    zip -qr "${DIST}/${module}-${lambda}.zip" . -x "*.git*" )

  # Limpiar la copia de _shared para no ensuciar el árbol de trabajo
  rm -rf "${dir}/_shared"

  # Subir con el mismo patrón que el buildspec
  key="lambdas/${module}/${lambda}/latest.zip"
  aws s3 cp "${DIST}/${module}-${lambda}.zip" "s3://${BUCKET}/${key}" >/dev/null

  # Metadatos desde config.json (si existe)
  cfg="${dir}/config.json"
  if [ -f "${cfg}" ]; then
    path=$(grep -o '"path"[^,]*' "${cfg}" | head -1 | cut -d'"' -f4)
    method=$(grep -o '"method"[^,]*' "${cfg}" | head -1 | cut -d'"' -f4)
    runtime=$(grep -o '"runtime"[^,}]*' "${cfg}" | head -1 | cut -d'"' -f4)
  else
    path=""; method=""; runtime="nodejs20.x"
  fi
  [ -z "${runtime}" ] && runtime="nodejs20.x"

  [ "${first}" = true ] && first=false || echo "," >> "${MANIFEST}.tmp"
  cat >> "${MANIFEST}.tmp" <<EOF
  {"module":"${module}","lambda":"${lambda}","name":"stay-${module}-${lambda}","s3_key":"${key}","path":"${path}","method":"${method}","runtime":"${runtime}"}
EOF
done < <(find "${ROOT}/lambdas" -mindepth 3 -maxdepth 3 -name package.json | sort)

echo "]" >> "${MANIFEST}.tmp"
mv "${MANIFEST}.tmp" "${MANIFEST}"

echo ""
echo "Manifest generado: ${MANIFEST}"
echo "Lambdas subidas a s3://${BUCKET}/lambdas/"
