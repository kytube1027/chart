@echo off
echo EtherEyes Trading Bot 설치 중...
echo.

REM Node.js가 설치되어 있는지 확인
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo 오류: Node.js가 설치되어 있지 않습니다.
    echo Node.js를 설치해주세요: https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js 버전 확인:
node --version
echo.

echo npm 버전 확인:
npm --version
echo.

echo 의존성 설치 중...
call npm install

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo 오류: 의존성 설치에 실패했습니다.
    pause
    exit /b 1
)

echo.
echo 설치 완료!
echo.
echo 서버를 시작하려면 start.bat을 실행하세요.
echo.
pause


