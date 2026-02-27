# 빠른 시작 가이드

## Windows에서 실행하기

### 1단계: Node.js 설치

1. [Node.js 공식 사이트](https://nodejs.org/)에서 LTS 버전 다운로드
2. 설치 프로그램 실행 및 설치
3. 설치 확인: 명령 프롬프트에서 `node --version` 입력

### 2단계: 프로젝트 설치

1. 프로젝트 폴더로 이동
2. `install.bat` 더블클릭 실행
3. 설치 완료까지 대기

### 3단계: 서버 시작

#### 방법 A: 일반 실행 (터미널 창이 열려있음)

1. `start.bat` 더블클릭 실행
2. 터미널 창을 닫지 않으면 서버가 계속 실행됩니다

#### 방법 B: PM2로 백그라운드 실행 (권장)

1. `start-pm2.bat` 더블클릭 실행
2. 서버가 백그라운드에서 실행됩니다
3. 터미널 창을 닫아도 서버가 계속 실행됩니다

**PM2 명령어:**
- 서버 상태 확인: `pm2 status`
- 로그 확인: `pm2 logs ethereyes-bot`
- 서버 재시작: `pm2 restart ethereyes-bot`
- 서버 중지: `pm2 stop ethereyes-bot`

### 4단계: 컴퓨터 재부팅 시 자동 시작 (PM2 사용 시)

명령 프롬프트에서 다음 명령어 실행:

```bash
pm2 startup
pm2 save
```

이제 컴퓨터가 재부팅되어도 서버가 자동으로 시작됩니다.

## 테스트

서버가 정상적으로 실행되면:

1. 콘솔에 "WebSocket 연결 성공" 메시지가 표시됩니다
2. Discord 채널에서 ★ 시그널 알림을 받을 수 있습니다
3. 서버는 24시간 실행되며 새로운 시그널을 감지합니다

## 문제 해결

### "Node.js가 설치되어 있지 않습니다" 오류

- Node.js를 설치했는지 확인
- 컴퓨터를 재시작
- 명령 프롬프트에서 `node --version`으로 확인

### "의존성 설치에 실패했습니다" 오류

- 인터넷 연결 확인
- 방화벽 설정 확인
- 관리자 권한으로 실행

### Discord 알림이 오지 않음

- `server.js` 파일에서 웹훅 URL 확인
- Discord 채널 권한 확인
- 서버 로그 확인 (`pm2 logs ethereyes-bot`)

### 서버가 계속 재시작됨

- `server.js` 파일의 설정 확인
- 인터넷 연결 확인
- Binance API 상태 확인

## 클라우드 배포 (컴퓨터를 항상 켜놓을 수 없을 때)

컴퓨터를 항상 켜놓을 수 없다면 클라우드 서비스에 배포하는 것을 권장합니다.

### Railway (무료, 간단)

1. [Railway](https://railway.app) 계정 생성
2. 새 프로젝트 생성
3. GitHub 저장소 연결
4. 자동 배포 완료

### Render (무료, 간단)

1. [Render](https://render.com) 계정 생성
2. 새 Web Service 생성
3. GitHub 저장소 연결
4. 자동 배포 완료

자세한 내용은 `README.md`를 참고하세요.


