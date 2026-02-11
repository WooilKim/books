# 도서관리대장

GitHub Discussions + GitHub Actions + GitHub Pages 기반 도서 관리 시스템

## 기능

| 기능 | 인터페이스 | 설명 |
|------|-----------|------|
| 도서 구매 신청 | Discussion (purchase-request) | 구매 요청 → 관리자 승인 → 도서 등록 |
| 도서 검색 | GitHub Pages | Fuse.js 기반 클라이언트 검색 (도서명, 저자, ISBN) |
| 도서 대여 | Discussion (rental) | 대여 가능 상태의 도서를 대여 |
| 도서 반납 | Discussion (rental) | 대여 중인 도서를 반납, 예약자에게 자동 알림 |
| 도서 예약 | Discussion (reservation) | 대여 중인 도서 예약 (최대 3순위) |
| 연체 알림 | GitHub Actions (cron) | 2주 경과 시 이메일 + Discussion 알림 |

## 구조

```
books/
├── .github/
│   ├── DISCUSSION_TEMPLATE/
│   │   ├── purchase-request.yml   # 구매 신청 폼
│   │   ├── rental.yml             # 대여/반납 폼
│   │   └── reservation.yml        # 예약 폼
│   └── workflows/
│       ├── handle-discussion.yml  # Discussion 이벤트 처리
│       ├── overdue-check.yml      # 매일 연체 체크 + 이메일
│       └── deploy-pages.yml       # Pages 자동 배포
├── data/
│   ├── books.json                 # 도서 목록 & 상태
│   ├── rentals.json               # 대여 이력
│   ├── reservations.json          # 예약 대기열
│   └── purchase-requests.json     # 구매 신청
├── docs/
│   ├── index.html                 # 카탈로그 UI
│   ├── style.css
│   └── app.js                     # Fuse.js 검색
└── README.md
```

## 설정 방법

### 1. Repository Settings

1. **Discussions 활성화**: Settings → General → Features → Discussions 체크
2. **Discussion Categories 생성**: Discussions 탭 → Categories에서 아래 3개 생성
   - `purchase-request` (구매 신청)
   - `rental` (대여/반납)
   - `reservation` (예약)
3. **Pages 활성화**: Settings → Pages → Source: "Deploy from a branch" → Branch: `gh-pages` / `/ (root)`
4. **Actions 권한**: Settings → Actions → General → Workflow permissions → "Read and write permissions" 선택

### 2. Repository Secrets

Settings → Secrets and variables → Actions에서 아래 시크릿 등록:

| Secret | 설명 |
|--------|------|
| `MAIL_USERNAME` | Gmail 주소 (예: `books@gmail.com`) |
| `MAIL_PASSWORD` | Gmail 앱 비밀번호 ([생성 방법](https://support.google.com/accounts/answer/185833)) |
| `ADMIN_EMAIL` | 연체 알림 수신 이메일 |

### 3. Gmail 앱 비밀번호 설정

1. Google 계정 → 보안 → 2단계 인증 활성화
2. 보안 → 앱 비밀번호 → "메일" 앱 선택 → 생성
3. 생성된 16자리 비밀번호를 `MAIL_PASSWORD` 시크릿에 저장

## 사용법

### 도서 구매 신청
1. Discussions 탭 → New Discussion → "구매 신청" 카테고리 선택
2. 폼 작성 (도서명, 저자, 사유)
3. 자동으로 `data/purchase-requests.json`에 기록

### 도서 등록 (관리자)
`data/books.json`에 직접 추가:
```json
{
  "id": "book-001",
  "title": "클린 코드",
  "author": "로버트 C. 마틴",
  "isbn": "9788966260959",
  "category": "개발",
  "status": "available",
  "currentHolder": null,
  "rentedAt": null,
  "addedAt": "2026-02-10T00:00:00Z"
}
```

### 도서 대여
1. GitHub Pages 카탈로그에서 도서 ID 확인
2. Discussions → "대여/반납" 카테고리 → 대여 선택 → 도서 ID 입력

### 도서 반납
1. Discussions → "대여/반납" 카테고리 → 반납 선택 → 도서 ID 입력
2. 예약자가 있으면 자동으로 @mention 알림

### 도서 예약
1. 대여 중인 도서를 예약하려면 Discussions → "예약" 카테고리
2. 최대 3순위까지 예약 가능
3. 반납 시 1순위부터 순서대로 알림

## 비즈니스 규칙

- 도서가 `available` 상태일 때만 대여 가능
- 대여 후 **2주(14일)** 경과 시 매일 연체 알림 발송
- 대여 중인 도서에 대해 최대 **3명**까지 예약 가능
- 반납 시 예약 1순위에게 자동 알림 → 직접 대여 신청 필요
- 본인이 대여한 도서만 반납 가능
- 동일 도서 중복 예약 불가

## 데이터 관리

모든 데이터는 `data/` 디렉토리의 JSON 파일에 저장됩니다.
Git history가 자연스러운 변경 이력(audit log) 역할을 합니다.

GitHub Actions가 데이터를 자동으로 업데이트하고 commit합니다.
`[skip ci]` 태그로 무한 루프를 방지합니다.
