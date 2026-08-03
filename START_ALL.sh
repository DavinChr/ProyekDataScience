#!/bin/bash
echo "=========================================="
echo "  Menjalankan MBG Bandung Dashboard"
echo "=========================================="
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echo "Memulai Backend Server (Port 3001) dengan PM2..."
cd "$DIR/server" || exit 1
if [ ! -d "node_modules" ]; then
    npm install
fi
npx pm2 start server.js --name mbg-backend || npx pm2 restart mbg-backend

echo "Memulai Frontend Server (Port 5173)..."
cd "$DIR" || exit 1
if [ ! -d "node_modules" ]; then
    npm install
fi
npm run dev
