#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -x "$HOME/.plums-node/node_modules/.bin/node" ]]; then
 apt-get update
 apt-get install -y ca-certificates nodejs npm
 npm install --prefix "$HOME/.plums-node" --no-fund --no-audit node@24
fi
export PATH="$HOME/.plums-node/node_modules/.bin:$PATH"
exec bash setup.sh "$@"
