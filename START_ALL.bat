@echo off
echo ==========================================
echo   Menjalankan MBG Bandung Dashboard
echo ==========================================
echo.
echo Membuka Backend Server (Port 3001)...
start "MBG Backend API" cmd /c "start-server.bat"

echo Membuka Frontend Server (Port 5173)...
start "MBG Frontend" cmd /c "start-frontend.bat"

echo.
echo Selesai! Kedua server sedang berjalan di jendela baru.
echo Silakan buka http://localhost:5173 di browser Anda.
echo.
echo Anda dapat menutup jendela ini.
pause
