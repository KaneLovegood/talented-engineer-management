@echo off
setlocal

echo ===================================================
echo   Starting Extraction OCR Worker (PP-OCRv6)
echo ===================================================

cd /d "%~dp0"

set PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True
if not exist ".env" copy ".env.example" ".env" >nul

if not exist ".venv\Scripts\python.exe" (
    echo [INFO] Creating virtual environment (.venv)
    python -m venv .venv
    echo [INFO] Installing requirements.txt
    .\.venv\Scripts\python.exe -m pip install --upgrade pip
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
)

echo [INFO] Running worker
echo ---------------------------------------------------
.\.venv\Scripts\python.exe -m src.worker %*

pause
