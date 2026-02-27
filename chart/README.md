# EtherEyes Trading Bot Server

컴퓨터가 꺼진 상태에서도 작동하는 Discord 알림 서버입니다.

## 기능

- Binance WebSocket을 통한 실시간 데이터 수신
- ATR Trailing Stop 기반 시그널 계산
- BFVG 매칭을 통한 ★ 시그널 감지
- Discord 웹훅을 통한 실시간 알림

## 설치 방법

### 1. Node.js 설치

Node.js가 설치되어 있지 않다면 [Node.js 공식 사이트](https://nodejs.org/)에서 설치하세요.

### 2. 프로젝트 설정

```bash
# 의존성 설치
npm install
```

### 3. 서버 실행

```bash
# 서버 시작
npm start
```

## 서버 유지 방법

### Windows에서 백그라운드 실행

#### 방법 1: PowerShell 사용

```powershell
# PowerShell에서 실행
Start-Process node -ArgumentList "server.js" -WindowStyle Hidden
```

#### 방법 2: pm2 사용 (권장)

```bash
# pm2 전역 설치
npm install -g pm2

# 서버 시작
pm2 start server.js --name ethereyes-bot

# 서버 상태 확인
pm2 status

# 로그 확인
pm2 logs ethereyes-bot

# 서버 재시작
pm2 restart ethereyes-bot

# 서버 중지
pm2 stop ethereyes-bot

# 서버 삭제
pm2 delete ethereyes-bot

# 시스템 재부팅 시 자동 시작 설정
pm2 startup
pm2 save
```

#### 방법 3: Windows 작업 스케줄러 사용

1. 작업 스케줄러 열기
2. 기본 작업 만들기
3. 트리거: 컴퓨터 시작 시
4. 동작: 프로그램 시작
   - 프로그램: `node`
   - 인수: `C:\프로젝트경로\server.js`
   - 시작 위치: `C:\프로젝트경로`

### Linux/Mac에서 백그라운드 실행

#### 방법 1: nohup 사용

```bash
nohup node server.js > bot.log 2>&1 &
```

#### 방법 2: systemd 사용 (Linux)

1. 서비스 파일 생성: `/etc/systemd/system/ethereyes-bot.service`

```ini
[Unit]
Description=EtherEyes Trading Bot
After=network.target

[Service]
Type=simple
User=your-username
WorkingDirectory=/path/to/project
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

2. 서비스 시작

```bash
sudo systemctl start ethereyes-bot
sudo systemctl enable ethereyes-bot
sudo systemctl status ethereyes-bot
```

#### 방법 3: pm2 사용 (권장)

```bash
# pm2 전역 설치
npm install -g pm2

# 서버 시작
pm2 start server.js --name ethereyes-bot

# 서버 상태 확인
pm2 status

# 로그 확인
pm2 logs ethereyes-bot

# 서버 재시작
pm2 restart ethereyes-bot

# 서버 중지
pm2 stop ethereyes-bot

# 시스템 재부팅 시 자동 시작 설정
pm2 startup
pm2 save
```

## 클라우드 배포 (권장)

컴퓨터가 항상 켜져있지 않다면 클라우드 서비스에 배포하는 것을 권장합니다.

### 무료 옵션

1. **Railway** (https://railway.app)
   - 무료 티어 제공
   - GitHub 연동으로 자동 배포
   - 간단한 설정

2. **Render** (https://render.com)
   - 무료 티어 제공
   - GitHub 연동
   - 자동 재시작

3. **Heroku** (https://www.heroku.com)
   - 무료 티어 제한적
   - GitHub 연동

### 배포 방법 (Railway 예시)

1. Railway 계정 생성
2. 새 프로젝트 생성
3. GitHub 저장소 연결
4. 환경 변수 설정 (필요 시)
5. 배포

## 설정 변경

`server.js` 파일에서 다음 설정을 변경할 수 있습니다:

```javascript
const SYMBOL = 'ETHUSDT'; // 거래 심볼
const INTERVAL = '1m'; // 인터벌 (1m, 5m, 15m, 1h, 4h, 1d)
const DISCORD_WEBHOOK_URL = 'your-webhook-url';
const DISCORD_USER_ID = 'your-user-id';
```

## 로그 확인

서버는 콘솔에 다음 정보를 출력합니다:

- 서버 시작/재시작
- WebSocket 연결 상태
- Discord 알림 전송 상태
- 오류 메시지

## 문제 해결

### 서버가 시작되지 않음

- Node.js가 설치되어 있는지 확인
- `npm install`이 실행되었는지 확인
- 포트가 사용 중이 아닌지 확인

### Discord 알림이 오지 않음

- 웹훅 URL이 올바른지 확인
- Discord 채널 권한 확인
- 서버 로그에서 오류 확인

### WebSocket 연결 오류

- 인터넷 연결 확인
- Binance API 상태 확인
- 방화벽 설정 확인

## 라이선스

MIT


