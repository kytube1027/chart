@echo off
echo EtherEyes Trading Bot (PM2) 시작 중...
echo.

REM Node.js가 설치되어 있는지 확인
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo 오류: Node.js가 설치되어 있지 않습니다.
    echo Node.js를 설치해주세요: https://nodejs.org/
    pause
    exit /b 1
)

REM PM2가 설치되어 있는지 확인
where pm2 >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo PM2가 설치되어 있지 않습니다. 설치 중...
    call npm install -g pm2
    echo.
)

REM node_modules 폴더가 없으면 의존성 설치
if not exist "node_modules" (
    echo 의존성 설치 중...
    call npm install
    echo.
)

REM PM2로 서버 시작
echo PM2로 서버 시작 중...
pm2 start server.js --name ethereyes-bot

echo.
echo 서버가 시작되었습니다!
echo.
echo 유용한 명령어:
echo   pm2 status          - 서버 상태 확인
echo   pm2 logs ethereyes-bot - 로그 확인
echo   pm2 restart ethereyes-bot - 서버 재시작
echo   pm2 stop ethereyes-bot - 서버 중지
echo   pm2 delete ethereyes-bot - 서버 삭제
echo.
pause


