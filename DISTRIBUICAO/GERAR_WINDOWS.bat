@echo off
setlocal
cd /d "%~dp0..\APP"
py -3.11 -m venv .buildvenv || exit /b 1
call .buildvenv\Scripts\activate.bat || exit /b 1
python -m pip install pyinstaller "pywebview>=5,<6" cryptography PyMySQL pyodbc Pillow || exit /b 1
python -m PyInstaller --noconfirm --clean --onedir --windowed --name NexSQL --icon "web\NexSQL.ico" --add-data "web;web" --add-data "cain24;cain24" --add-data "regras_catalogo.json;." --collect-all webview --hidden-import pymysql --hidden-import pyodbc --hidden-import PIL.Image --collect-submodules cryptography desktop.py || exit /b 1
echo Build experimental em APP\dist\NexSQL. Homologue antes de distribuir.
