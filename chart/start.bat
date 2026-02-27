@echo off
echo EtherEyes Trading Bot 서버 시작 중...
echo.

REM Node.js가 설치되어 있는지 확인
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo 오류: Node.js가 설치되어 있지 않습니다.
    echo Node.js를 설치해주세요: https://nodejs.org/
    pause
    exit /b 1
)

REM node_modules 폴더가 없으면 의존성 설치
if not exist "node_modules" (
    echo 의존성 설치 중...
    call npm install
    echo.
)

REM 서버 시작
echo 서버 시작 중...
node server.js

pause


