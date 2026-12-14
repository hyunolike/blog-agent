<div align="center">

<img src="docs/images/banner.svg" alt="~/ask hyunolike — 블로그 글을 근거로 답하는 AI 채팅" width="820">

<br>
<br>

**[hyunolike 기술 블로그](https://hyunolike.tistory.com)의 글을 근거로 답하고, 어느 글에서 가져왔는지 함께 알려주는 AI 채팅**

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vercel AI SDK](https://img.shields.io/badge/AI_SDK_7-000000?logo=vercel&logoColor=white)
![NVIDIA](https://img.shields.io/badge/NVIDIA_API-76B900?logo=nvidia&logoColor=white)
![Upstash](https://img.shields.io/badge/Upstash_Redis-00E9A3?logo=upstash&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white)

</div>

> [블로그에서 사용하기](https://hyunolike.tistory.com/) · [채팅 화면 바로 열기](https://blog-agent-ruddy.vercel.app/embed)

<br>

## 소개 영상 🎬

https://github.com/user-attachments/assets/a620696a-b0b8-47b7-994d-a1af05d0aa76

20초 소개 영상입니다. 영상 속 답변은 화면 시연용입니다. 원본은 [`docs/video/brag.mp4`](docs/video/brag.mp4)에 있습니다.

<br>

## 프로젝트 소개 📝

기술 블로그에 글이 70개를 넘어가면서, 처음 온 사람이 원하는 글을 찾기가 어려워졌습니다. 채용 담당자는 "장애를 어떻게 대응했는지"를 알고 싶어 하고, 검색으로 들어온 방문자는 "systemd timer를 왜 썼는지"만 궁금합니다. 두 사람 모두 글 목록을 처음부터 훑어야 했습니다.

`blog-agent`는 블로그 오른쪽 아래에 채팅 버튼을 하나 답니다. 질문을 받으면 블로그 글에서 관련된 부분을 찾아 답변의 근거로 제공하고, 인용한 글의 링크를 함께 보여줍니다. 모델에는 글에 없는 사실을 만들지 않고, 근거가 부족하면 그 한계를 밝히도록 지시합니다. AI 답변이므로 원문과 함께 확인해야 합니다.

<br>

## 핵심 기능 ✨

### 1. 블로그 글을 근거로 답합니다

답변의 `[1]` 같은 출처 번호를 누르면 해당 글로 이동합니다. 실제 인용한 글만 답변 아래 출처 카드로 보여줍니다.

### 2. 보고 있는 글을 알고 답합니다

글 페이지에서 채팅을 열면 "이 글 3줄 요약해줘" 같은 질문을 바로 할 수 있습니다. 인덱스에 있는 글이면 그 글의 요약을 첫 번째 근거로 넣고, 본문 조각도 함께 제공합니다.

### 3. 기술 용어를 정확히 찾습니다

벡터 검색과 키워드 검색을 함께 씁니다. `RequiresMountsFor`나 `ORA-28040`처럼 정확한 철자가 중요한 용어는 키워드 검색으로 보완합니다. 임베딩 호출이 실패해도 키워드 검색으로 계속 진행합니다.

### 4. 모델이 늦거나 실패하면 다른 모델이 이어받습니다

기본 모델이 답변을 시작하기 전에 실패하거나 지연되면 두 번째 모델로 넘깁니다. 두 모델이 모두 실패해도 검색된 관련 글 링크는 보여줍니다.

### 5. 스크립트 한 줄로 붙입니다

티스토리 스킨에 `<script>` 한 줄만 넣으면 됩니다. 채팅 화면은 iframe 안에서 돌아가서 블로그 스킨의 CSS와 서로 영향을 주지 않습니다.

<br>

## 화면 🖥️

실제 모델을 연결해 로컬에서 확인한 화면입니다.

| PC: 질문에 출처와 함께 답한 화면 | 모바일: 글 페이지에서 "이 글 3줄 요약해줘" |
| :---: | :---: |
| <img src="docs/images/widget-desktop.png" alt="PC에서 채팅 패널이 열린 화면" width="560"> | <img src="docs/images/embed-mobile.png" alt="모바일에서 글 페이지 기준으로 열린 채팅 화면" width="240"> |

<br>

## 기술 스택 💡

| 영역 | 기술 |
| --- | --- |
| 앱 | Next.js 16 (App Router), React 19, TypeScript 6 |
| AI | Vercel AI SDK 7, NVIDIA API 카탈로그 (답변 모델과 임베딩) |
| 검색 | 직접 구현한 BM25와 벡터 검색, RRF 결합 (별도 DB 없이 `data/index.json`) |
| 수집 | cheerio, turndown, GitHub Actions |
| 요청 제한 | Upstash Redis |
| 테스트 | Vitest |
| 배포 | Vercel |

<br>

## 구조 🏛

<img src="docs/images/architecture-3d.png" alt="티스토리 위젯이 Vercel 채팅 API를 호출하고, API가 앱에 포함된 검색 인덱스와 Upstash 요청 제한, NVIDIA 모델을 사용하는 구조. GitHub Actions가 블로그 글을 수집해 인덱스를 커밋하면 Vercel이 재배포한다." width="1000">

위쪽은 질문과 답변, 아래쪽은 검색 인덱스를 갱신하는 흐름입니다. 티스토리는 별도로 운영되며, 채팅 화면과 API는 Vercel에 배포됩니다.

- **Vercel:** `widget.js`, `/embed`, `/api/chat`을 제공합니다. 배포에 포함된 `data/index.json`을 읽어 메모리에서 BM25와 벡터 검색을 결합합니다.
- **NVIDIA API:** 질문과 글 조각의 임베딩을 만들고, 검색된 근거로 답변을 생성합니다.
- **Upstash Redis:** IP별 요청 수와 전체 일일 요청 수, 기본 모델의 일시 제한 상태를 공유합니다. 블로그 본문과 대화 기록을 저장하는 용도는 아닙니다.
- **GitHub Actions → develop → Vercel:** 후보 인덱스를 자동 평가한 뒤 커밋합니다. 준비된 운영 빌드의 지문과 화면을 확인한 후 같은 배포 ID를 승격합니다.

대화 기록은 브라우저의 `sessionStorage`에 보관합니다. 서버에 대화 이력을 영구 저장하지 않으며, 답변 생성 시에는 최근 메시지를 모델 API로 보냅니다.

수집이 실패해도 채팅은 마지막으로 배포된 인덱스로 계속 동작합니다.

### 저장소 구조

```text
.
├── ingest/            # sitemap 읽기, 본문 추출, 조각 나누기, 인덱스 빌드
├── lib/               # 검색, 프롬프트, 모델 전환, 요청 제한
├── app/
│   ├── api/chat/      # 스트리밍 채팅 API
│   └── embed/         # iframe에 들어가는 채팅 화면
├── public/widget.js   # 티스토리 스킨이 불러가는 위젯
├── data/index.json    # 수집한 글과 검색용 임베딩
├── .github/workflows/ingest.yml  # 예약 수집과 인덱스 커밋
├── eval/              # 검색 품질과 답변 품질 평가
├── tests/             # 단위 테스트와 실제 글 HTML 테스트 데이터
└── docs/              # 구조도, 화면, 영상, 설계 문서
```

<br>

## 이렇게 만든 이유 🤔

#### 1. 벡터 DB를 두지 않았습니다

블로그 규모에서는 파일 하나를 읽어 메모리에서 비교하는 구성이 충분하다고 판단했습니다. 별도 검색 DB 없이 수집 결과를 배포에 포함하므로, 인덱스가 바뀌면 재배포가 필요합니다.

#### 2. 키워드 검색을 직접 만들었습니다

한국어 기술 글은 한글 문장 안에 영문 용어가 섞여 있습니다. 한글은 두 글자씩 끊어 색인하고 영문 용어는 단어 그대로 색인합니다. 형태소 분석기를 두지 않고도 기술 용어를 검색하고, 의미 검색과 함께 순위를 합칠 수 있습니다.

#### 3. 모델 전환은 첫 글자가 나가기 전에만 합니다

답변이 절반쯤 나오다가 다른 모델의 답으로 바뀌면 읽는 사람이 더 혼란스럽습니다. 그래서 답이 시작된 뒤에 끊기면 모델을 바꾸지 않고 "다시 시도" 버튼을 보여줍니다.

<br>

## 로컬 실행

Node.js 22 이상이 필요합니다. 저장소에 인덱스가 포함되어 있어, 기존 글로 채팅을 확인할 때는 수집을 다시 실행하지 않아도 됩니다.

```bash
npm ci
cp .env.example .env.local   # NVIDIA_API_KEY, CHAT_MODELS 채우기
npm run dev                 # http://localhost:3000/dev-host.html 에서 위젯 확인
```

인덱스를 갱신하려면 `npm run ingest`를 실행합니다. 로컬에서 Redis 설정을 비워두면 메모리 요청 제한을 사용하며, 배포에서는 인스턴스 사이에 요청 수를 공유하도록 Redis를 설정합니다.

기본 검증은 API 키 없이 실행할 수 있습니다.

```bash
npm test
npm run test:coverage
npm run typecheck
npm run build
# .env.local을 읽지 않고 NVIDIA 키도 비워 키워드 검색만 평가 (macOS/Linux)
NVIDIA_API_KEY='' node --import tsx eval/retrieval.ts
npm run rag:gate # 네트워크 자체를 차단한 고정 평가셋 검사
```

### PR 검사와 커버리지

[`CI`](.github/workflows/ci.yml)는 모든 PR과 `develop` push에서 Node.js 22로 단위 테스트(커버리지 포함), 키워드 검색 평가, 타입 검사, 빌드를 실행합니다. 비밀키를 넣지 않으므로 NVIDIA API는 호출하지 않습니다. 커버리지 보고서는 `coverage-<run_id>-<attempt>` artifact로 7일 동안 받을 수 있습니다. 테스트가 닿지 않는 API 진입점과 UI도 0%로 드러나도록 범위에 넣었고, 최소 커버리지 기준은 두지 않았습니다.

### 별도 실행하는 모델 평가

`npm run eval:retrieval`은 `.env.local`의 `NVIDIA_API_KEY`가 있으면 질문을 임베딩해 하이브리드 검색을 평가하고, 없으면 키워드 검색만 평가합니다. `npm run eval:answers -- <model> [model...]`은 키가 필요하며 실제 답변을 생성합니다. 질문과 검색된 글이 제공자에게 전송되고 할당량을 쓰므로 PR CI에는 넣지 않았습니다.

답변 아래 👍/👎 평가는 개인정보 마스킹 후 Upstash Redis에 90일 동안 저장합니다. 활성화된 `feedback` 워크플로는 매일 04:30 KST에 `npm run feedback:auto`를 실행합니다. 상태와 해시만 비공개 Redis에 180일 동안 저장하며 원문이나 자동 정답을 공개 Git에 쓰지 않습니다. 저장에 실패한 항목은 다음 실행에서 다시 처리합니다. 개인정보 의심 항목은 격리하고 출처가 없는 항목은 미분류로 둡니다. 👍도 정답으로 확정하지 않습니다.

기존 `/admin`과 수동 `npm run feedback` 내보내기는 진단용으로 남아 있으며 자동화에서는 호출하지 않습니다. 고정 평가셋을 바꾸면 게이트가 실패합니다.

## 배포

Vercel에 저장소를 연결하고 프로덕션 브랜치를 `develop`으로 설정합니다.

### Vercel 환경변수

Production에 아래 변수를 설정합니다. 도메인 값은 자신의 배포 주소와 블로그 주소로 바꿉니다. API 키는 [NVIDIA API 카탈로그](https://build.nvidia.com)에서, Redis REST URL과 토큰은 Upstash에서 발급합니다. 키와 토큰은 서버 환경변수로 관리하고 저장소에 커밋하지 않습니다.

| 변수 | 타입 | 값 또는 용도 |
| --- | --- | --- |
| `NVIDIA_API_KEY` | Secret | NVIDIA API 키 |
| `CHAT_MODELS` | Config | `nvidia/nemotron-3.5-lightning-30b-a3b,nvidia/nemotron-3.5-bolt-e4b` |
| `APP_ORIGIN` | Config | `https://blog-agent-ruddy.vercel.app` (끝에 `/` 없이) |
| `FRAME_ANCESTORS` | Config | `https://hyunolike.tistory.com` |
| `UPSTASH_REDIS_REST_URL` | Secret | Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Secret | Redis REST 토큰 |

`EMBEDDING_MODEL`은 선택 사항입니다. 수집의 기본값은 `nvidia/nemotron-3.5-embed-1b`이며, 채팅은 인덱스에 기록된 모델로 질문을 임베딩합니다.

운영 반영은 아래 자동화 경로를 사용합니다. 환경변수를 바꾸면 새 빌드가 필요합니다. `/api/release`는 commit, corpus, gold, 검색 설정의 지문만 공개합니다.

### GitHub 자동 수집

Settings → Secrets and variables → Actions에 아래 값을 한 번 설정합니다. 운영 토큰은 저장소 환경설정으로만 전달합니다.

| 구분 | 이름 | 용도 |
| --- | --- | --- |
| Secret | `NVIDIA_API_KEY` | 새 문서의 임베딩. 반복 게이트에는 사용하지 않음 |
| Secret | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | 비공개 분류, 배포 intent와 잠금. 쓰기 토큰 필요 |
| Secret | `VERCEL_TOKEN` | 기존 Vercel 프로젝트의 준비 배포와 승격, 복구 |
| Secret | `VERCEL_AUTOMATION_BYPASS_SECRET` | 배포 보호를 켠 프로젝트의 자동 smoke 검사에 필요 |
| Variable | `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID`, `RAG_GITHUB_REPO_ID` | 기존 프로젝트, 팀, GitHub 숫자 저장소 ID |
| Variable | `RAG_PRODUCTION_DOMAIN` | `blog-agent-ruddy.vercel.app`처럼 프로토콜 없는 운영 도메인 |
| Variable | `RAG_AUTOMATION_ENABLED` | 나머지 설정을 준비한 뒤 `true`로 활성화 |
| Variable | `EMBEDDING_MODEL` | 선택. 현재 baseline과 다른 모델은 자동 승격 보류 |

`vercel.json`은 Git 자동 배포를 끕니다. 따라서 활성화 준비 없이 이 변경만 병합하면 이후 Git push가 운영에 자동 반영되지 않습니다. 기존 서비스는 유지됩니다. Vercel Git 연동과 운영 브랜치 `develop`은 유지하고 시스템 환경변수 노출을 켜야 배포 commit을 검증할 수 있습니다. Actions의 `develop` 직접 쓰기를 허용해야 수집 결과를 커밋할 수 있습니다. 예약 워크플로 파일은 GitHub 기본 브랜치에도 있어야 실행됩니다.

활성화 후 `ingest`는 매일 04:00 KST에 후보를 평가한 뒤 갱신합니다. `RAG publish`는 develop CI 통과나 수집의 명시적 dispatch로 시작하고 전체 검증을 실행합니다. 준비된 production 빌드를 두 번 검사하고 승격 intent를 저장한 다음 같은 ID를 승격합니다. 최대 세 번의 검사에서 연속 두 번 성공해야 정상 배포로 확정합니다. `RAG reconcile`은 15분마다 상태를 대조하고 배포 후 장애를 확인하면 직전 정상 배포로 사건당 한 번 복구를 요청합니다. 모든 운영 쓰기는 같은 concurrency 그룹과 Redis 잠금을 사용합니다. GitHub pending 작업이 교체돼도 다음 수집 실행이 현재 develop 배포를 다시 요청합니다.

토큰 누락, 평가 실패, 불명확한 API 응답은 성공으로 처리하지 않습니다. 불명확한 승격은 실제 alias로 확인하며 요청을 반복하지 않습니다. 최초 도입 시 현재 운영 배포에 `/api/release`가 없으면 기존 `/embed`와 `/widget.js`를 두 번 확인한 배포를 복구 대상으로 기록합니다. 이는 AI 답변 품질 검증을 뜻하지 않습니다. 생성 결과를 찾지 못한 경우나 외부에서 alias를 바꾼 경우는 자동화를 보류합니다. 비공개 Redis의 `auto:release:<projectId>:state`와 `:creation`을 확인해야 하며, 원인을 모른 채 상태를 삭제해 재요청하면 안 됩니다.

현재 자동 게이트는 키워드 검색의 알려진 정답 적중과 순위 회귀, 인덱스 무결성을 검사합니다. 현재 기준 적중률은 97.3%입니다. 하이브리드 검색이나 생성 답변의 품질을 보증하지 않습니다. 실행 코드, 의존성, 워크플로 전체의 설치 지문도 고정하므로 콘텐츠 외 변경은 `unknown`으로 보류합니다. 새 벡터 누락도 실패합니다. Orama, AST, Kiwi 실험과 캐시 기반 하이브리드 게이트는 후속 범위입니다. 새 유료 서비스는 추가하지 않았지만 기존 모델 호출과 호스팅, Actions 및 Redis의 무료 한도는 사용량에 따라 소진될 수 있습니다.

설계와 검증 기록은 [구현 보고서](docs/superpowers/specs/free-rag-pipeline/implementation-report.md)에 있습니다.

### 티스토리 연결

스킨 편집 → HTML에서 `</body>` 바로 위에 아래 스크립트를 넣습니다. 다른 프로젝트로 배포했다면 스크립트 주소도 바꿉니다.

```html
<script src="https://blog-agent-ruddy.vercel.app/widget.js" defer></script>
```

PC 스킨의 위젯을 모바일에서도 쓰려면 관리 → 꾸미기 → 모바일에서 “모바일 웹 자동 연결”을 끄고 실제 기기에서 확인합니다.

### 모델 API 사용 범위

NVIDIA Developer Program의 무료 API는 개발과 평가 용도입니다. 일반 방문자 대상 정식 운영에는 운영을 허용하는 계약과 제공 환경을 갖추거나 다른 모델 제공자로 전환해야 합니다. 자세한 내용은 [NVIDIA 공식 FAQ](https://docs.api.nvidia.com/nim/docs/product)를 참고합니다.

<br>

## 만든 사람 👤

| <img src="https://github.com/hyunolike.png" width="120" alt="hyunolike"> |
| :---: |
| [hyunolike](https://github.com/hyunolike) |
| [기술 블로그](https://hyunolike.tistory.com) |
