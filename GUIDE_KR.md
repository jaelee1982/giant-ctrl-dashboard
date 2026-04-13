# GIANT CTRL — AI Operations Dashboard 빌드 가이드

> Marc Cleroux (Tenfold Marketing) 영상 기반, Giant Korea 브랜드용 커스텀 버전
> 원본 영상: https://www.youtube.com/watch?v=3goUyxUZZEY

---

## 현재 상태

**완료된 항목:**
- ai-dashboard.html (메인 커맨드 센터)
- research.html (콘텐츠 리서치)
- pipeline.html (콘텐츠 파이프라인 칸반)
- performance.html (퍼포먼스 분석)
- agents.html (AI 에이전트 팀)
- clients.html (클라이언트/브랜드 관리)
- proxy.js (AI 스크립트 생성 로컬 서버)

**완료됨 (v1.1):**
- Instagram Graph API → proxy.js 백엔드 경유 (CORS 해결)
- ai-dashboard.html + performance.html 실시간 연동
- Railway 배포용 package.json

**미완료 (API 키 필요):**
- YouTube Data API v3 연결
- X (Twitter) API 연결

---

## STEP 0: 사전 준비

### 1. Claude Code 설치
```bash
# Claude Pro 플랜 ($20/mo) 이상 필요
# 설치 확인
claude --version
```

### 2. Node.js 설치 확인
```bash
node --version  # v18 이상 권장
```

### 3. Instagram Graph API (이미 설정 완료)
- Meta Graph API 토큰이 proxy.js의 `IG_TOKEN` 환경변수로 설정됨
- Railway 배포 시 환경변수 `IG_TOKEN`에 토큰 입력
- Apify 불필요 (직접 API 사용)

### 4. YouTube API Key 발급
1. Google Cloud Console → 프로젝트 생성
2. YouTube Data API v3 활성화
3. Credentials → API Key 생성 (무료 티어로 충분)

### 5. X (Twitter) API (선택)
- Developer Portal에서 Bearer Token 발급
- 기본 무료 티어로 제한적 사용 가능

---

## STEP 1: 대시보드 실행 (현재 바로 가능)

```bash
# 대시보드 폴더로 이동
cd giant-dashboard

# 로컬 서버 실행
node proxy.js

# 브라우저에서 접속
# http://localhost:3001/ai-dashboard.html
```

현재 데모 데이터로 전체 UI가 동작합니다. API 키 없이도 확인 가능.

---

## STEP 2: Claude Code로 디자인 커스텀 (선택)

원본 영상에서는 `/frontend-design` 플러그인을 먼저 설치합니다.
디자인을 변경하고 싶으면 Claude Code에서 다음 프롬프트 사용:

```
ai-dashboard.html의 디자인 시스템을 수정해줘.
- 배경색을 [원하는 색]으로 변경
- 액센트 컬러를 [원하는 색]으로 변경
- 폰트를 [원하는 폰트]로 변경
나머지 5개 페이지도 동일하게 적용해줘.
```

---

## STEP 3: Instagram 연동 (이미 완료)

proxy.js가 Meta Graph API를 서버 사이드에서 호출합니다 (CORS 문제 없음).
`/api/instagram` 엔드포인트가 프로필, 미디어, 인사이트를 한 번에 반환.

ai-dashboard.html과 performance.html이 자동으로 실시간 데이터를 표시합니다.

Railway 배포 시 환경변수 설정:
```
IG_TOKEN=EAA... (Instagram Graph API 토큰)
```

---

## STEP 4: YouTube API 연결

```
YouTube Data API v3를 performance.html과 ai-dashboard.html에
연결해줘.

API Key: [YOUR_YOUTUBE_API_KEY]
채널 핸들: [YOUR_YOUTUBE_HANDLE]

3단계 API 호출:
1. Search API로 채널 ID 조회
2. Channels API로 구독자/조회수 통계
3. Search + Videos API로 최근 10개 영상의 상세 통계

결과를 대시보드 소셜 카드와 퍼포먼스 테이블에 반영.
```

---

## STEP 5: 라이브 새로고침 버튼 연결

```
ai-dashboard.html 소셜 퍼포먼스 섹션과
performance.html 상단에 있는 "↻ Refresh Live Data" 버튼에
실제 기능을 연결해줘.

클릭 시:
- Instagram Graph API(proxy 경유)와 YouTube API를 병렬 실행
- 각 카드/테이블에 로딩 상태 표시
- 모든 지표, 스파크라인, 탑 포스트 데이터 갱신
- 마지막 새로고침 타임스탬프 localStorage에 저장
- Instagram 데이터를 localStorage에 캐시 (1시간)
```

---

## STEP 6: AI 스크립트 생성기 활성화

proxy.js가 이미 포함되어 있습니다. pipeline.html의 "Script This" 버튼이
proxy.js의 /generate 엔드포인트를 호출합니다.

```bash
# proxy.js 실행 상태에서 pipeline.html의 스크립트 버튼 클릭하면
# Claude CLI가 자동으로 스크립트 생성
node proxy.js
```

커스텀 시스템 프롬프트를 변경하려면 Claude Code에서:

```
pipeline.html의 스크립트 생성 시스템 프롬프트를 수정해줘.
현재 역할: Giant Korea의 소셜 미디어 콘텐츠 작성자
톤: [원하는 톤/스타일]
타겟: [타겟 오디언스]
항상 포함: 브랜드명, CTA, 해시태그
```

---

## STEP 7: localStorage 영속성

이미 구현되어 있습니다:
- `ctrl_pipeline_board`: 칸반 보드 상태
- `ctrl_pipeline_ideas`: 리서치/퍼포먼스에서 추가된 아이디어
- pipeline.html 로드 시 자동 복원

---

## STEP 8: 추가 커스텀 (Claude Code 프롬프트)

### 브랜드별 대시보드 분리
```
clients.html의 각 브랜드 카드에서 클릭하면
해당 브랜드 전용 대시보드 뷰로 전환되게 해줘.
Giant Fragrance, Giant Hair, Giant Japan, Giant US 각각
별도의 소셜 데이터와 파이프라인을 보여줘.
```

### 주간 리포트 자동 생성
```
performance.html에 "주간 리포트 생성" 버튼을 추가해줘.
클릭하면 proxy.js를 통해 Claude에게 지난 7일간의
퍼포먼스 데이터를 기반으로 IC 메모 형식의 주간 리포트를
자동 생성하도록 해줘.
```

### 경쟁사 모니터링 추가
```
research.html의 Competitor Pulse 섹션에
Apify를 사용해서 경쟁 브랜드 3개의 Instagram 계정을
주기적으로 스크래핑하고 실시간 비교 테이블을 추가해줘.
```

---

## 파일 구조

```
giant-dashboard/
├── ai-dashboard.html   ← 메인 커맨드 센터
├── research.html       ← 콘텐츠 리서치
├── pipeline.html       ← 콘텐츠 파이프라인 (칸반)
├── performance.html    ← 퍼포먼스 분석
├── agents.html         ← AI 에이전트 팀
├── clients.html        ← 클라이언트/브랜드 관리
├── proxy.js            ← Node 서버 + IG API 프록시 + AI 생성
├── package.json        ← Railway 배포용
└── GUIDE_KR.md         ← 이 문서
```

---

## 비용 구조 (월간 추정)

| 항목 | 비용 |
|------|------|
| Claude Code Pro | $20/mo |
| Instagram Graph API | 무료 (Meta 제공) |
| YouTube API | 무료 |
| X API (Basic) | 무료 |
| Railway 호스팅 | ~$5/mo |
| **합계** | **~$25/mo** |

기존 SaaS 스택 (Hootsuite + Sprout Social + 기타) 대비 90%+ 비용 절감 가능.

---

## 핵심 포인트

1. **프레임워크 불필요**: 순수 HTML/CSS/JS. 빌드 파이프라인 없음.
2. **백엔드 불필요**: proxy.js가 로컬에서 모든 것을 처리.
3. **배포 불필요**: 로컬에서 실행. 필요하면 Vercel/Netlify에 정적 배포 가능.
4. **코딩 불필요**: Claude Code가 모든 수정/추가 기능을 처리.
5. **완전 커스텀**: 모든 것이 수정 가능. 디자인, 데이터, 기능 전부.
