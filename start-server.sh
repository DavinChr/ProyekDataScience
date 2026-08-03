#!/bin/bash
echo "=========================================="
echo "  MBG Bandung - Backend API Server"
echo "=========================================="
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR/server" || exit 1

if [ ! -d "node_modules" ]; then
    echo "node_modules tidak ditemukan, menjalankan npm install..."
    npm install
fi

echo ""
echo "Memulai server Express di http://localhost:3001 ..."
echo "Tekan Ctrl+C untuk menghentikan server."
echo ""
node server.js
