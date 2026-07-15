# link-reminder

유튜브, 뉴스, 블로그 등의 링크를 가입 없이 즉시 저장하고 나중에 바로 다시 여는 모바일 앱 MVP입니다.

> 저장은 즉시, 꺼낼 때는 바로. 정리는 나중에.

현재 구현 범위는 Phase 1(로컬 저장 경험)과 Phase 2 기반(익명 사용자, 서버 동기화, 최근 링크 목록)입니다. 메타데이터 추출, AI, 친구 기능, 고급 UI는 이 기반의 동작과 테스트가 확인될 때까지 의도적으로 구현하지 않습니다.

## 기술 스택

- Mobile: Expo 55, React Native, TypeScript, Expo Router, SQLite, SecureStore, TanStack Query, Zustand
- API: Node.js, NestJS, Prisma, PostgreSQL, Swagger, Pino
- Infra: PostgreSQL 16, Redis 7, Docker Compose
- Monorepo: pnpm workspace

## 구조

```text
link-reminder/
├── apps/
│   ├── mobile/              # Expo 앱, SQLite Outbox/캐시, 동기화
│   └── api/                 # 익명 인증, 링크 저장/목록 API, Prisma
├── packages/
│   ├── config/              # 앱 이름, 스킴, 도메인 등 교체 가능한 제품 설정
│   └── shared/              # 공통 타입과 보수적 URL 정규화
├── docker-compose.yml
├── pnpm-workspace.yaml
└── .env.example
```

`packages/eslint-config`는 두 앱의 공통 TypeScript 규칙을 제공합니다.

## 로컬 실행

필수 도구는 Node.js 22 이상, pnpm 10 이상, Docker, iOS/Android Development Build 환경입니다. Expo Go 전용 구조가 아닙니다.

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:generate
pnpm db:migrate --name init
```

Windows PowerShell에서는 환경 파일을 다음처럼 복사할 수 있습니다.

```powershell
Copy-Item .env.example .env
```

각 프로세스 실행:

```bash
pnpm dev:api
pnpm dev:worker
pnpm dev:mobile
```

동시 실행:

```bash
pnpm dev
```

- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs`
- Health: `http://localhost:3000/health`

실기기에서는 `.env`의 `EXPO_PUBLIC_API_URL`을 개발 PC의 LAN IP로 바꿔야 합니다. Android Emulator에서는 일반적으로 `http://10.0.2.2:3000`을 사용합니다.

## Docker

```bash
docker compose up -d
docker compose ps
docker compose logs postgres redis
```

PostgreSQL은 `localhost:5432`, Redis는 `localhost:6379`에 노출됩니다. 볼륨은 `postgres_data`, `redis_data`입니다.

## 환경 변수

| 변수 | 설명 | 개발 기본값 |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL 연결 문자열 | `.env.example` 참조 |
| `REDIS_URL` | 향후 BullMQ 연결 | `redis://localhost:6379` |
| `JWT_SECRET` | 익명 access token 서명 키 | 반드시 교체 |
| `JWT_REFRESH_SECRET` | 익명 refresh token 서명 키 | 반드시 교체 |
| `PORT` | API 포트 | `3000` |
| `LOG_LEVEL` | Pino 로그 레벨 | `info` |
| `EXPO_PUBLIC_API_URL` | 모바일이 호출할 API | `http://localhost:3000` |
| `EXPO_PUBLIC_DEEP_LINK_SCHEME` | 딥링크 스킴 | `linkreminder` |

표시명, 프로젝트명, 발신명, 앱스토어명, 스킴, 도메인, 로고/아이콘 경로는 `packages/config/src/index.ts` 한 곳에서 관리합니다.

## Prisma migration

초기 migration은 `apps/api/prisma/migrations/20260715010000_init`에 포함되어 있습니다.

```bash
pnpm db:generate
pnpm db:migrate
```

새 migration을 만들 때:

```bash
pnpm --filter @link-reminder/api exec prisma migrate dev --name <name>
```

## 익명 사용자 구조

앱 최초 실행은 서버를 호출하지 않습니다. 첫 Outbox 동기화 때만 `/v1/auth/anonymous`를 호출합니다. 앱이 만든 `deviceId`로 User와 Device를 발급하고 access/refresh token, `userId`, `deviceId`를 SecureStore에 저장합니다. 같은 기기의 재발급 요청은 기존 User/Device를 사용합니다.

향후 계정 연결은 기존 User에 Identity를 추가하고 `accountType`만 `REGISTERED`로 바꾸는 방식으로 확장합니다. 데이터 복사를 전제로 하지 않습니다.

## Local Outbox와 캐시

SQLite 파일은 `link-reminder.db`입니다. `local_outbox`에는 다음을 저장합니다.

- `local_id`, `client_request_id`, `url`, `source`, `shared_at`
- `item_type` (`LINK`만 현재 생성 가능)
- `sync_status`, `retry_count`, `last_error`, `created_at`, `updated_at`

`local_link_cache`는 로컬 임시 카드와 서버 링크를 함께 보관합니다. 서버 ID가 생기기 전에는 `local:<local_id>`, 동기화 후에는 `server:<user_link_id>`를 캐시 키로 사용합니다.

저장 순서는 URL 최소 검증 → SQLite Outbox와 임시 카드의 단일 트랜잭션 → 성공 UI입니다. 이 경로에는 `fetch`나 인증 갱신이 없습니다. 저장 성공 기준은 SQLite 트랜잭션 완료이며 네트워크 실패는 저장 실패가 아닙니다.

앱 재실행 시 캐시를 먼저 읽고 `SYNCING`에서 중단된 레코드를 `PENDING`으로 복구합니다. 그 뒤 백그라운드에서 다음 순서로 처리합니다.

1. PENDING 조회 및 SYNCING 전이
2. 필요한 경우 익명 자격 발급
3. `POST /v1/user-links`
4. 성공 시 서버 ID 매핑 및 SYNCED
5. 네트워크/5xx는 PENDING, 유효하지 않은 요청은 FAILED
6. 첫 서버 페이지를 캐시에 병합

서버는 `(userId, clientRequestId)`와 `(userId, contentId)` 유니크 제약을 모두 사용합니다. 같은 요청 재전송과 같은 URL 재저장 모두 새 UserLink를 만들지 않습니다.

## Item 확장 기반

사용자가 저장한 공통 상태와 날짜의 기준 모델은 `Item`입니다. 기존 `UserLink.id`를 그대로 `Item.id`로 사용하므로 기존 `userLinkId`, 캐시 키, 멱등 요청 관계는 변경되지 않습니다. `UserLink`는 Item과 1:1인 링크 상세로서 `contentId`와 `originalUrl`을 유지합니다.

`UserLink.userId`는 기존 `(userId, contentId)` 유니크 인덱스와 빠른 중복 검사를 보존하기 위한 호환성 보조 컬럼입니다. 소유권·상태·저장/완료/보관/삭제 시각의 기준은 항상 Item입니다.

현재 생성 가능한 ItemType은 `LINK`뿐입니다. `NOTE`, `IMAGE`, `FILE`은 enum과 동기화 handler 확장점만 있으며 생성 요청은 거부됩니다. 로컬 동기화는 `ItemSyncHandler`를 통해 분기하고 현재는 `LinkItemSyncHandler`만 등록합니다. 기존 Outbox의 URL과 멱등성 키는 제거하지 않습니다.

Reminder는 `userLinkId`가 아니라 `itemId`를 참조합니다. 따라서 향후 다른 Item 유형도 같은 알림 구조를 사용할 수 있지만, 현재 알림 API와 UI는 구현하지 않았습니다.

친구 공유를 도입할 때는 `SharedLink`가 아닌 다음의 `SharedItem` 모델을 추가합니다. 이번 migration에는 공유 테이블을 만들지 않습니다.

```text
SHARED_ITEM
- item_id
- sender_id
- share_type
- message
```

## API

현재 제공하는 엔드포인트:

- `POST /v1/auth/anonymous`
- `POST /v1/auth/refresh`
- `POST /v1/user-links`
- `GET /v1/user-links?limit=20&cursor=<uuid>&status=UNREAD`
- `GET /v1/user-links/:id`
- `PATCH /v1/user-links/:id`
- `DELETE /v1/user-links/:id`

목록은 offset이 아니라 cursor pagination을 사용하며 최대 50건입니다. 저장 API는 URL 정규화, Content 최소 레코드, UserLink, 멱등 요청 기록만 처리합니다. 웹페이지 다운로드나 AI 호출은 하지 않습니다.

## 모바일 Development Build

```bash
pnpm --filter @link-reminder/mobile prebuild
pnpm --filter @link-reminder/mobile ios
pnpm --filter @link-reminder/mobile android
pnpm dev:mobile
```

iOS 빌드는 macOS와 Xcode가 필요합니다. EAS를 사용할 경우 Development Build profile을 추가한 뒤 `eas build --profile development`로 빌드할 수 있습니다.

## 공유 확장 상태

`app/share.tsx`는 공유 URL 유입 화면이며 앱 내부 저장과 동일한 네트워크 없는 저장 서비스를 사용합니다. `app.config.ts`에는 iOS App Group entitlement 확장 지점이 있습니다.

이번 기반 작업에는 실제 iOS Share Extension Target과 Android share Activity 생성은 포함하지 않았습니다. 따라서 OS 공유 시트에서 앱을 직접 선택하는 기능은 아직 실제 기기에서 동작하지 않습니다. 네이티브 Target이 추가될 때도 공유 확장은 App Group의 SQLite Outbox 기록까지만 기다리고 서버는 호출하지 않아야 합니다. 세부 계약은 `apps/mobile/share-extension/README.md`에 있습니다.

## 테스트와 타입 검사

```bash
pnpm typecheck
pnpm test
pnpm --filter @link-reminder/shared test
pnpm --filter @link-reminder/mobile test
```

Prisma 생성·린트·빌드·타입 검사·전체 테스트를 한 번에 검증하려면 다음 명령을 사용합니다. `verify:config`는 API Prisma 스키마와 Expo 공개 설정을 실제 로컬 `.env` 기준으로 확인합니다.

```bash
pnpm verify
pnpm verify:config
pnpm bench:local
```

현재 테스트 대상:

- HTTP(S) 최소 검증
- 보수적 URL 정규화와 YouTube URL 통합
- 저장 경로에 네트워크 요청이 없고 Outbox/임시 카드가 생성되는지
- 오프라인 동기화 실패 후 PENDING 유지
- 동기화 성공 후 SYNCED 및 서버 ID 매핑
- 앱 재실행을 가정한 SYNCING → PENDING 복구
- LINK Item과 UserLink의 동일 ID 1:1 관계
- Item 완료·보관 상태와 Reminder의 Item 참조
- NOTE, IMAGE, FILE 생성 거부와 미지원 Outbox 유형 차단
- 기존 링크 API 응답 필드 유지

## 성능 측정

개발 빌드는 URL이나 토큰 없이 `localStorageMs`, 저장 완료 피드백 시간, 최근 100건의 p95를 `[save-feedback]` 로그로 남깁니다. 목표는 p95 500ms 이하입니다. 실제 Share Extension Target의 시작 시각은 Target 구현 후 동일 metric에 연결해야 합니다.

API가 실행 중일 때 다음 벤치마크를 실행할 수 있습니다.

```bash
pnpm bench:api
pnpm bench:local
BENCH_REQUESTS=500 BENCH_CONCURRENCY=20 pnpm bench:api
```

Windows PowerShell:

```powershell
$env:BENCH_REQUESTS=500
$env:BENCH_CONCURRENCY=20
pnpm bench:api
```

스크립트는 p50, p95, max를 출력합니다. 목표는 개발 환경에서도 `POST /v1/user-links` p95 200ms 이하이지만, 최종 수치는 Docker DB와 API를 실제 실행한 환경과 함께 기록해야 합니다. AI 처리 시간은 이 측정에 포함하지 않습니다.

`pnpm bench:local`은 동일한 2개 INSERT 트랜잭션에서 `item_type` 컬럼 추가 전후를 Node.js SQLite로 비교합니다. 이는 회귀 비교용 마이크로 벤치마크이며 Expo Development Build의 실제 기기 p95를 대체하지 않습니다.

## AI Provider 교체

AI는 아직 구현하지 않았습니다. Phase 4에서 `AiAnalysisProvider` 인터페이스와 Mock Provider를 먼저 추가하고, 실제 사업자 구현은 별도 어댑터로 연결합니다. API 키가 없을 때도 저장·조회·동기화가 항상 동작해야 합니다.

## 현재 미구현 기능

- 실제 Share Extension / Android share Activity
- 모바일 링크 상세·완료·보관·삭제 UI(API는 유지·제공)
- Metadata Extractor와 BullMQ processor
- AI Provider와 분석 결과 UI
- 추천, 개인 알림
- Apple/Google 계정 연결
- 친구 공유와 공동 알림
- App Intent, Quick Settings Tile

`pnpm dev:worker`는 현재 Nest application context만 시작하며 Phase 3 processor가 아직 없음을 로그로 알립니다. Redis는 다음 단계의 BullMQ 연결을 위해 Docker에만 준비되어 있습니다.

## 플랫폼 제약과 알려진 문제

- Expo Go만으로는 iOS Share Extension과 App Intent를 검증할 수 없습니다.
- iOS 공유 확장은 App Group 컨테이너를 사용해야 하며 일반 앱 sandbox의 SQLite 파일에 직접 접근할 수 없습니다.
- 실제 Android 기기에서 `localhost`는 개발 PC가 아니므로 LAN IP가 필요합니다.
- iOS 네이티브 Development Build는 Windows에서 생성할 수 없습니다. EAS 또는 macOS/Xcode가 필요합니다.
- 네트워크 오류의 재시도 횟수는 기록하지만, 지속형 `next_retry_at` 기반 지수 백오프 스케줄러는 아직 없습니다. 현재는 앱 시작/네트워크 복구 시 재시도합니다.
- 계정 연결 전 데이터는 익명 User에 귀속되지만 Identity 모델과 연결 API는 다음 범위입니다.
- 실제 기기 p95와 Docker API 벤치마크는 해당 런타임이 준비된 환경에서 측정해야 합니다.
