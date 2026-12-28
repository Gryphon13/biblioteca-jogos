#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -f "${1:?Informe o caminho de dist/index.js do PGlite}"
for file in tests/*.mjs; do
  case "$file" in
    tests/auditoria.mjs|tests/navegacao.mjs) continue ;;
    tests/esquema.mjs|tests/recuperacao.mjs|tests/colunas.mjs|tests/extra-db.mjs|tests/fichas.mjs|tests/fila-instagram.mjs) node "$file" "$1" ;;
    *) node "$file" ;;
  esac
done
python3 -B -m unittest discover -s tests -p 'test_*.py'
