#!/usr/bin/env sh
# Launch the Lumi Vite dev server from this script's own folder.
# Validate Node.js/npm and install missing dependencies before starting Vite.
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js 20.19+ or 22.12+ and npm are required."
  exit 1
fi

node -e "const v=process.versions.node.split('.').map(Number); const ok=(v[0]===20 && v[1]>=19) || (v[0]>=22 && (v[0]>22 || v[1]>=12)); if(!ok) process.exit(1)" || { echo "This project requires Node.js 20.19+ or 22.12+."; exit 1; }

if [ ! -f node_modules/three/package.json ] || [ ! -f node_modules/gsap/package.json ] || [ ! -f node_modules/vite/package.json ]; then
  echo "Installing project dependencies. An internet connection is required the first time."
  npm install
fi

exec npm run dev -- --host 127.0.0.1
