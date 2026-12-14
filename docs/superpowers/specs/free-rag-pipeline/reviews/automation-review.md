# 사람 검토 제거 — 자동화 변경 검토와 조치

- 날짜: 2026-12-14
- 대상: [자동화 설계](../automated-design.md)의 변경된 운영 정책.
- 최초 검토 입력: [동결 사본](automated-design.reviewed-v1.md), SHA-256 `b87e05144fc8db4a55476fa1c3c7d2ebab9427e160e999d63d58cb5cb2f71bac`.
- 방식: 기존 무중단 선호를 유지한 EGM Stage 7 범위 검토. 독립 native subagent 세 개, fork_turns none.
- 상태: 세 검토자 completed. 원시 Major 3건을 문서에서 보완했다. 수정본의 독립 재검토와 전체 구현 준비 검토는 실행하지 않았다.

## 검토 범위

사람 승인 대기를 제거하는 자동 gate, 고정 기준과 자동 라벨의 분리, 무료 반복 평가, 배포 상태와 실패 복구를 검토했다. 외부 URL은 검토자 문맥에 넣지 않았으며 부모 대화를 전달하지 않았다. 전체 의존성 호환성, 구현 명세, 실제 배포 권한과 실행 환경을 통과시켰다는 결과가 아니다.

## Design Critic — completed

검토자 `/root/automation_design`은 설치된 design_critic persona와 feature-spec-standard, 자동화 문서 전체, 이전 설계, `lib/feedback.ts`, `eval/feedback.ts`, feedback/ingest/ci workflow를 읽었다. 외부 URL과 이전 검토 보고서의 본문을 읽지 않았고 파일 변경, 설치와 빌드는 하지 않았다.

### AUTO-D1 — Major — 승격 결과 불명확 및 runner 종료의 복구

- **원문 근거:** §7.2 “promoted 이전의 실패는 held”, §7.3 “candidate와 이전 배포를 구분할 수 없으면 … failed/unknown으로 기록”. 최초 입력 122행과 136행.
- **실패 경로:** 승격 API가 실제 도메인을 변경한 뒤 timeout되거나 runner가 종료되면 작업 상태는 이전 단계인데 운영에는 미검증 후보가 남을 수 있다. 다음 실행이 마지막 정상 manifest만 읽으면 이를 발견하지 못한다.
- **수정:** 승격 전에 후보 ID, 직전 정상 ID와 평가 해시를 promotion_pending intent로 영속화한다. 새 후보 처리 전에 실제 도메인과 미완료 상태를 대조한다. 응답 불명확과 작업 중단은 reconciling으로 처리하고 별도 예약 대조 작업을 둔다. 복구 시도 횟수도 영속화해 재시작으로 무한 반복되지 않게 한다.
- **조치:** 설계 §1, §7.2~7.3, §8~§10에 반영. 자동 대조의 주기는 목표일 뿐 즉시 복구 SLA가 아님을 명시했다. 구현과 재현 테스트는 미실행이다.

### AUTO-D2 — Major — cursor 전진으로 피드백이 유실되는 경로

- **원문 근거:** §8 “자동 게이트가 실패한 실행을 cursor 완료 처리해 새 피드백을 잃지 않게 한다.” 최초 입력 145행.
- **실패 경로:** 분류 결과 저장에 실패했는데 cursor가 전진하면 다음 실행에서 입력을 건너뛴다. 원시 피드백의 90일 TTL 뒤에는 복구할 수도 없다. idempotency key만으로 처리 결과 영속화를 보장하지 못한다.
- **수정:** 배포 gate 결과와 피드백 완료를 분리한다. 각 입력의 terminal 분류와 집계가 저장된 경우에만 cursor 완료를 허용하고, 실패는 재처리 대상으로 남긴다. 관측한 입력의 TTL 만료는 성공 대신 expired 집계로 남긴다.
- **조치:** 설계 §8과 §10에 반영. 처리 코드는 변경하지 않았다.

## Structural — completed

검토자 `/root/automation_structure`은 structural persona와 feature-spec-standard, 자동화 문서 1~191행 전체와 같은 폴더 README를 읽었다. 상대 링크의 대상 존재를 확인했고 필수 사람 승인과 충돌하는 흐름, 제목 계층·표·목록·펜스의 중대한 결함은 발견하지 못했다. 이전 보고서 및 외부 URL, 이전 설계 본문은 읽지 않았으며 쓰기와 빌드는 하지 않았다.

이 결과는 구조 범위의 clean이며 구현 준비 완료를 뜻하지 않는다.

## Style — completed

검토자 `/root/automation_style`은 style persona와 자동화 문서 전체 1~191행을 읽었다. 이전 보고서·이력·외부 URL을 읽지 않았고 파일 변경과 빌드는 하지 않았다.

### AUTO-T1 — Major — 사후 검사의 혼합 결과와 unknown

- **원문 근거:** §7.2 “promoted → verified”, §7.3 “연속 2회 필수 검사 실패면 … 복구”. 최초 입력 122행과 134~136행.
- **문제:** fail→pass→fail, pass→fail→pass와 unknown이 어떤 종료 상태가 되는지 없다. 검증하지 못한 후보를 정상 버전으로 기록할 여지가 있다.
- **수정:** 최대 3회 안에 연속 2회 모든 필수 검사가 pass인 경우만 verified로 기록한다. unknown은 성공으로 세지 않으며 조건 미충족은 복구 대상으로 처리한다. 정상 기록은 갱신하지 않는다.
- **조치:** 설계 §7.3과 §10에 반영. 실제 상태 전이 검사는 미실행이다.

## 남은 작업

자동화 부분의 문서 보완을 이전 전체 검토의 A01~A10 완료로 처리하지 않는다. 최초 snapshot producer, 완전한 직렬화 스키마, 고정 의존성과 offline 격리 명령, Vercel 자동 도메인 연결 제어, 배포 상태의 실제 영속화 및 복구 검사는 구현 전 명세와 검증을 이어가야 한다.

최신 구조도는 [자동화 3D 구조도](../../../../images/free-rag-architecture-automated-3d.png)다. 내장 imagegen으로 기존 그림을 편집했고, 그림 역시 설계안으로 표시했다. 운영 코드와 실제 배포 설정은 변경하지 않았다.
