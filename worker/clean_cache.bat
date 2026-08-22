@echo off
setlocal
echo ===================================================
echo   Cleaning PaddleOCR ^& Worker Cache
echo ===================================================

echo [INFO] Deleting PaddleX ^& PaddleOCR model cache...
powershell -Command "Remove-Item -Recurse -Force \"$env:TEMP\talent-pdf-worker-paddlex\" -ErrorAction SilentlyContinue; Remove-Item -Recurse -Force \"$env:USERPROFILE\.paddlex\" -ErrorAction SilentlyContinue; Remove-Item -Recurse -Force \"$env:USERPROFILE\.paddleocr\" -ErrorAction SilentlyContinue; Remove-Item -Recurse -Force \"$env:USERPROFILE\.cache\paddle\" -ErrorAction SilentlyContinue"

echo [OK] Done! Cache cleaned successfully.
pause
