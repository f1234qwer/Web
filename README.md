# -_-
## 관리자 기능 및 실행 환경

### 개발 환경

- Frontend: React, Vite, JavaScript
- Backend: Node.js 24, Express
- Database: MySQL 8.4
- Infrastructure: Docker, Docker Compose, Nginx
- File Upload: Multer

### 관리자 기능

- 강좌 등록 및 조회
- 섹션 등록
- MP4 강의 영상 등록
- ZIP 학습 자료 등록 및 교체
- 메인 화면 팝업 등록, 교체 및 비활성화
- 수강생 질문 조회 및 답변 등록·수정

### 파일 관리 정책

| 파일 유형 | 허용 형식 | 최대 용량 |
|---|---|---|
| 강의 영상 | MP4 | 300MB |
| 학습 자료 | ZIP | 30MB |
| 팝업 이미지 | PNG, JPG, JPEG | 5MB |

업로드 파일은 UUID 기반 파일명으로 관리하며 Docker Volume에 저장한다. 영상 및 학습 자료는 관리자 또는 해당 강좌의 수강 권한이 있는 사용자만 접근할 수 있도록 설계하였다.

### 환경변수 설정

`.env.example`을 복사하여 `.env` 파일을 생성하고 DB 비밀번호 및 세션 비밀키를 설정한다.

```bash
cp -n .env.example .env
```

`.env` 파일은 GitHub에 업로드하지 않는다.

### 기본 실행 환경 테스트

```bash
docker compose up -d --build
docker compose ps
```

- 접속 주소: http://localhost:8080
- 서버 상태 확인: http://localhost:8080/api/health

### 통합 실행 방법

팀원 코드 및 의존성 통합 완료 후 실행한다.

```bash
docker compose -f compose.production.yaml up -d --build
```

### 컨테이너 종료

```bash
docker compose down
```

DB 및 업로드 파일 보존을 위해 `docker compose down -v` 명령어는 사용하지 않는다.

### 현재 개발 상태

- Docker 및 Nginx 기본 실행 환경 구축 완료
- 관리자 프론트엔드 구현 및 Mock API 기반 기능 테스트 완료
- 관리자 백엔드 API 및 파일 관리 코드 작성 완료
- 백엔드 문법 및 Docker 설정 검사 완료
- 공통 인증, DB, API 연결 및 통합 테스트 예정