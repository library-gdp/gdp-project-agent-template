---
name: sdd-workflow
description: 사용자가 Spec Driven Development(SDD), SDD 워크플로우, 스펙 기반 개발, "워크플로우로 작업해줘"를 요청하거나 기능 구현·리팩터링·버그 수정 같은 개발 작업을 단계별 산출물과 함께 수행하라고 요청할 때 사용한다. 요구사항과 인수 조건을 정의하고 설계·구현·테스트·리뷰·검증 결과를 추적한다. SDD 워크플로우에 대한 직접적인 요청이 없다면 이 스킬을 호출하지 않는다.
---

# Spec Driven Development 워크플로우

요구사항(R) → 인수 조건(AC) → 인수 테스트(AT) → 검증 결과를 연결해 어떤 근거로 구현을 완료했는지 추적할 수 있게 한다.
전체 워크플로우에서는 아래 여덟 단계의 스킬을 순서대로 호출한다. 호출 도구가 없으면 `.agent/skills/<스킬 이름>/SKILL.md`를 읽고 따른다.

## 준비

1. 문서 저장과 조회에는 [document-storage](../document-storage/SKILL.md)를 사용한다. 새 워크플로우는 작업 내용을 설명하는 이름으로 **작업 하나**를 준비한다. 기존 작업이라면 [재개 절차](#중단된-워크플로우-재개)를 따른다.
2. `git status --short`와 `git branch --show-current`로 작업 트리를 확인한다. 커밋되지 않은 변경이 있으면 섞일 수 있음을 알리고 진행 여부를 확인한다. 원격 기본 브랜치(`git symbolic-ref --short refs/remotes/origin/HEAD`)에 있으면 `<type>/<작업의 영문 kebab-case>` 브랜치를 만들어 전환한다. 다른 브랜치라면 계속할지 새로 분기할지 확인한다.
3. 모든 단계와 하위 에이전트에 같은 작업 정보를 전달한다. 개별 단계만 수행할 때도 이 작업의 입력 문서와 아래 산출물 규칙을 사용한다.

## 단계별 문서

각 단계의 스킬이 정의한 Markdown 템플릿을 사용한다. 아래 경로는 **같은 작업 루트 기준 상대 경로**다. 모든 문서를 지정된 단계 디렉터리에 두고 루트에 직접 두지 않는다. `N`은 현재 iteration 번호(1~3)로 치환한다.

| 단계 스킬 | 타임라인 단계 | 디렉터리 | 필수 산출물과 작성 순서 |
|---|---|---|---|
| [sdd-explore](../sdd-explore/SKILL.md) | `explore` | `00.explore/` | `EXPLORE.md` |
| [sdd-plan](../sdd-plan/SKILL.md) | `plan` | `01.plan/` | `ACCEPTANCE_CRITERIA.md`, `ACCEPTANCE_TEST_PLAN.md`, `PLAN.md` |
| [sdd-architecture](../sdd-architecture/SKILL.md) | `architecture` | `02.architecture/` | `SOFTWARE_ARCHITECTURE.md`, `DATA_ARCHITECTURE.md`, `FLOW_CHART.md` |
| [sdd-implementation](../sdd-implementation/SKILL.md) | `implementation` | — | 코드 변경만 수행한다. 수행 기록은 Test에 전달한다. |
| [sdd-test](../sdd-test/SKILL.md) | `test` | `04.test/iteration-N/` | `TEST_REPORT.md` |
| [sdd-review](../sdd-review/SKILL.md) | `review` | `05.review/iteration-N/` | `REVIEW.md` |
| [sdd-verification-gate](../sdd-verification-gate/SKILL.md) | `verification_gate` | `06.verification_gate/iteration-N/` | `EVALUATION.md` |
| [sdd-report](../sdd-report/SKILL.md) | `report` | `07.report/` | `REPORT.md` |

- 표의 문서는 모두 **작업별 문서**다. `document-storage`에 작업 정보, 상대 경로, 본문을 전달하고 각 문서의 고정 링크를 받는다. 필수 산출물이 모두 저장되면 다음 단계로 넘어간다.
- 프로젝트의 현재 상태를 설명하는 **일반 문서**는 읽기만 한다. 코드와 불일치하면 Explore에 기록하고 Report의 후속 제안으로 남긴다.
- 인수 조건은 `PLAN.md`에 고정한 버전을 기준으로 삼는다. 설계는 변경 이력을 확인해 최신 결정을 사용한다. 반복 단계는 해당 N의 문서에만 결과를 남기고 이전 반복의 기록을 보존한다.

## 수행 시간 및 토큰

- 단계 시작 시 `node .agent/skills/sdd-workflow/scripts/timeline.mjs start`로 시작 시각을 얻는다.
- 마지막 문서를 완성할 때 `node .agent/skills/sdd-workflow/scripts/timeline.mjs end <단계> <N 또는 -> <시작 시각>`을 실행한다. 위 표의 타임라인 단계 이름을 쓴다. Implementation부터 Verification Gate까지는 N을, 나머지는 `-`를 쓴다.
- 출력한 JSON 한 줄을 바꾸지 말고 마지막 문서 끝 `## 수행 기록`의 `jsonl` 코드 블록에 넣는다. Implementation은 구현 직후 측정하고 같은 N의 `TEST_REPORT.md`에 Test 기록과 함께 넣는다. Report는 자신의 기록까지 집계한다. Claude Code에서만 토큰 사용량을 측정하며 원본 대화와 세션 ID는 문서에 포함하지 않는다.

## 진행 순서와 불변 규칙

1. Explore → Plan → Architecture 순으로 수행한다. Plan에서 인수 조건을 사용자에게 보여 주고 확인 후 확정한다(처음부터 확인 생략을 지시한 경우 제외). 이후 인수 조건을 수정하거나 범위 밖의 기능을 구현하지 않는다.
2. Implementation → Test → Review → Verification Gate를 N=1부터 수행한다. 설계 변경은 `sdd-architecture`의 변경 절차를 따른다. 인수 테스트만 수행하고 단위·통합 테스트는 작성하거나 수행하지 않는다.
3. Gate가 재시도이면 해당 `EVALUATION.md`의 피드백으로 N을 1 늘려 Implementation부터 반복한다. 통과하면 Report로 간다. 3회째에도 불합격이면 "최대 iteration 초과 통과"로 종료하고 미충족 인수 조건을 Report와 PR에 명시한다.
4. Report에서 최종 문서를 완성하고 저장한 뒤 저장소 규칙과 사용자 지시에 따라 커밋·push·PR을 진행한다.

모든 단계에서 `AGENTS.md`의 제약을 지킨다. 단계 종료마다 작업 ID, 단계와 N, 문서 링크 또는 코드 변경, 핵심 결과와 다음 단계를 짧게 보고한다.

## 중단된 워크플로우 재개

1. `document-storage`로 기존 작업 정보를 복원하고 이 작업의 문서 목록, 원문과 수행 기록을 확인한다. 재개할 때는 새 작업을 만들지 않는다.
2. `EXPLORE.md`의 브랜치·기준 커밋과 현재 작업 트리를 대조하고 계획과 인수 조건을 복원한다. 산출물이 일부만 있으면 이미 확정한 문서와 사용자 확인을 보존하고 누락분부터 작성한다.
3. 마지막 `EVALUATION.md`가 재시도이면 다음 N으로, 통과이면 Report로 간다. 더 진행한 기록이 있다면 그 N의 첫 누락 문서부터 이어 간다. `TEST_REPORT.md`까지 있으면 Review, `REVIEW.md`까지 있으면 Gate가 다음 단계다. 테스트 보고서를 남기기 전에 중단됐다면 코드 변경과 구현 완료 여부를 먼저 점검한다. 복구할 수 없는 측정값은 미측정으로 보고한다.
4. `07.report/REPORT.md`까지 있으면 문서를 다시 올리지 않는다. 커밋·원격 브랜치·PR 상태를 확인해 남은 절차만 진행한다.
