@echo off
echo ==========================================
echo   MBG Bandung - Backend API Server
echo ==========================================
cd /d "%~dp0server"

if not exist "node_modules" (
    echo node_modules tidak ditemukan, menjalankan npm install...
    npm install
    if errorlevel 1 (
        echo ERROR: npm install gagal. Pastikan Node.js sudah terinstall.
        pause
        exit /b 1
    )
    echo Instalasi selesai!
)

echo.
echo Memulai server Express di http://localhost:3000 ...
echo Tekan Ctrl+C untuk menghentikan server.
echo.
node server.js
pause
