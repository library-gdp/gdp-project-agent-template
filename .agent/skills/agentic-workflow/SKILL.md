---
name: agentic-workflow
description: 사용자가 "에이전틱 워크플로우", "agentic workflow", "요구사항 정의부터 해줘", "완료 조건 정의하고 작업해줘", "phase 나눠서 구현·검증 루프로 진행해줘"처럼 요구사항 정의 → 목표(완료 조건) 정의 → 아키텍처 제안 → phase 계획 → 구현·검증 루프 순서의 작업을 요청할 때 사용한다. 5개 단계 스킬을 순서대로 호출하고, phase마다 구현 서브에이전트와 깨끗한 컨텍스트의 검증 서브에이전트를 최대 3회 돌려 runs/ 아래에 기록을 남긴다. 사용자가 SDD·스펙 기반 개발·인수 조건 기반 작업을 지정하면 이 스킬 대신 sdd-workflow를 사용한다. 에이전틱 워크플로우에 대한 직접적인 요청이 없다면 이 스킬을 호출하지 않는다.
---

# Agentic 워크플로우

개발 작업을 5개 단계로 나누어 수행하고, 단계마다 산출물을 `runs/<작업 디렉토리>/` 아래에 남겨라. 개발자는 산출물만 읽고도 무엇을 왜 하기로 했고 어디까지 됐는지 파악할 수 있어야 한다.

이 워크플로우의 축은 **검증 가능한 완료 조건**과 **구현·검증 역할 분리**다. 2단계에서 "무엇이 되면 끝인가"를 검증 가능한 형태로 못 박고, 5단계에서 구현 서브에이전트와 독립된 검증 서브에이전트가 그 조건으로 합격 여부를 가른다.

## 단계와 스킬

| # | 단계 | 호출할 스킬 | 산출물 위치 | 산출물 |
|---|---|---|---|---|
| 1 | Requirement Definition | `agentic-requirement` | `00.requirement/` | `REQUIREMENTS.md` |
| 2 | Goal Definition | `agentic-goal` | `01.goal/` | `GOALS.md` |
| 3 | Architecture Proposal | `agentic-architecture` | `02.architecture_proposal/` | `ARCHITECTURE_PROPOSAL.md` |
| 4 | Planning | `agentic-planning` | `03.planning/` | `PLAN.md` |
| 5 | Work Loop | `agentic-work-loop` | `04.work_loop/` | `WORK_LOG.md`, 코드 변경 |

"산출물 위치"는 작업 디렉토리(`$TASK_DIR`) 기준 상대 경로다.

각 단계는 반드시 해당 스킬을 호출해 그 절차를 따르라. 스킬을 호출하는 도구(Claude Code의 Skill 도구 등)가 없으면 `.agent/skills/<스킬 이름>/SKILL.md`를 읽고 따른다. 단계를 건너뛰거나 순서를 바꾸지 마라.

## sdd-workflow와의 관계

이 저장소에는 `sdd-workflow`(Spec Driven Development, 8단계) 워크플로우도 있다. 둘은 독립적이며 한 작업에서 섞어 쓰지 않는다.

- **`agentic-workflow`** — 완료 조건을 먼저 못 박고 phase 단위로 구현·검증 서브에이전트 루프를 돌린다. 산출물이 가볍고, 아키텍처 변경을 사용자에게 제안해 승인받는 단계가 있다.
- **`sdd-workflow`** — 인수 조건·인수 테스트 계획·테스트 리포트·리뷰·검증 게이트·리포트까지 산출물 중심으로 전 과정을 문서화한다. 추적성이 필요한 작업에 쓴다.

사용자가 SDD, 스펙 기반 개발, 인수 조건(acceptance criteria)을 지정하면 `sdd-workflow`를 쓴다. 어느 쪽인지 분명하지 않으면 사용자에게 물어라.

## 공통 규칙

### 작업 디렉토리

- 모든 산출물은 워크스페이스 루트의 `runs/` 아래, 작업별 서브디렉토리에 둔다.
- 서브디렉토리 이름은 `<YYYYMMDD>_<HHMM>_<작업이름>` 형식이다. 예: `20261224_1830_postgresql_migration`
  - `<작업이름>`은 작업 내용을 나타내는 영문 소문자·숫자·밑줄(`[a-z0-9_]`)로 짓는다.
  - 날짜·시간은 워크플로우 시작 시점의 로컬 시각이다. `date +%Y%m%d_%H%M`으로 얻어라.
  - 전체 이름은 80자 이하여야 한다. 날짜·시간 접두사가 14자이므로 `<작업이름>`은 66자 이하로 짓는다.
- 단계 디렉토리 이름은 `<두 자리 번호>.<단계 이름>` 형식이다. 번호는 `00`부터 단계 순서대로 붙인다: `00.requirement`, `01.goal`, `02.architecture_proposal`, `03.planning`, `04.work_loop`. 번호 없는 이름(예: `requirement/`)으로 디렉토리를 만들지 마라.
- 디렉토리 번호는 경로에만 쓴다. 타임라인의 `<stage>` 값에는 번호를 붙이지 않는다.
- 이하 문서에서 `$TASK_DIR`은 `runs/<작업 디렉토리>`(워크스페이스 루트 기준 상대 경로)를 가리킨다.

### 기록(`runs/`)과 중앙 문서(`docs/`)

워크스페이스의 문서는 성격이 다른 두 종류로 나뉘고, 다루는 방법도 다르다.

- **기록 — `runs/<작업 디렉토리>/`**: 이 워크플로우의 각 작업(run)이 어떻게 수행되었는지를 그 시점 기준으로 남긴 기록이다.
  - 해당 run이 진행되는 동안에만 각 단계 스킬의 절차에 따라 쓴다.
  - **끝난 run의 산출물은 변경하지 않는다.** 과거 기록이 현재 코드·설계와 맞지 않더라도 고치거나 지우지 마라. 기록은 그 시점의 사실로 남는 것이 목적이다.
  - 다른 작업의 `runs/` 디렉토리를 읽는 것은 괜찮지만 수정하지 마라.
  - `runs/`는 `.gitignore`로 Git에서 제외되는 로컬 기록이다. 커밋하지 마라. PR 본문처럼 저장소 밖에서 볼 문서에서 `runs/` 아래 파일을 링크하지 마라.
- **중앙 문서 — `docs/`**: 프로젝트가 현재 어떻게 되어 있는지 설명하는 문서다. 지속적으로 변경·개선·최신화되는 대상이다.
  - 워크스페이스 루트의 `docs/` 아래에 두고 SCM(git)으로 버전을 관리한다.
  - **이 워크플로우의 단계는 중앙 문서를 현재 형상을 파악하는 입력으로 읽기만 하고, 만들거나 고치지 않는다.** 중앙 문서 최신화는 이 워크플로우의 범위가 아니며, 필요하면 `project-documentation` 스킬로 따로 수행한다.

이 워크플로우의 단계가 남기는 문서는 모두 `runs/`에 쓴다.

### 타임라인 기록

단계별 수행 시간과 토큰 사용량을 집계하기 위해, 각 단계 스킬은 시작과 끝에 다음 명령으로 타임라인을 기록한다.

```bash
node .agent/skills/sdd-workflow/scripts/timeline.mjs mark "$TASK_DIR" <stage> <iteration|-> start
node .agent/skills/sdd-workflow/scripts/timeline.mjs mark "$TASK_DIR" <stage> <iteration|-> end
```

- 이 스크립트는 `sdd-workflow`와 **공유**한다. 경로가 `sdd-workflow` 아래인 것은 의도된 것이며, 두 워크플로우의 단계 이름을 모두 알고 있다. 이 스크립트를 복사하거나 `agentic-workflow` 아래로 옮기지 마라.
- `<stage>`: `requirement`, `goal`, `architecture_proposal`, `planning`, `work_loop`
- `<iteration>`: Work Loop 단계는 `<phase 번호>.<시도 번호>`(예: `2.1`, `2.3`), 나머지 단계는 `-`
- 기록은 `$TASK_DIR/.timeline.tsv`에 쌓인다. 이 파일을 손으로 고치지 마라.
- 토큰 사용량은 Claude Code 세션 transcript를 읽어 집계하므로 Claude Code에서만 집계된다. 다른 에이전트에서는 세션이 `unknown`으로 기록되고 수행 시간만 집계된다.

집계 출력이 필요하면 다음을 실행한다.

```bash
node .agent/skills/sdd-workflow/scripts/timeline.mjs summary "$TASK_DIR"
```

### 사용자 확인 체크포인트

이 워크플로우에는 사용자 확인이 필요한 지점이 두 군데 있다. 사용자가 처음부터 "확인 없이 진행"을 지시했다면 두 체크포인트를 모두 건너뛰고, 건너뛰었다는 사실을 산출물에 적어라.

1. **Goal Definition 이후** — 완료 조건은 이후 모든 판단의 기준이므로, `GOALS.md`의 완료 조건 목록을 보여주고 확인받는다. 확인 뒤에는 수정하지 않는다.
2. **Architecture Proposal 이후** — 코드베이스가 어떤 형태로 바뀔지에 대한 **제안**이므로 사용자 승인이 필수다. 승인 없이 Planning으로 넘어가지 마라.

### 불변 규칙

- `GOALS.md`는 Goal Definition 체크포인트가 끝난 뒤 수정하지 않는다. 이후 모든 단계는 이 문서를 기준으로 판단한다.
- 완료 조건 밖의 기능은 구현하지 않는다. 필요해 보이면 구현하지 말고 "후속 제안"으로 기록하라.
- Architecture Proposal은 사용자 승인 전에 구현에 들어가지 않는다.
- Work Loop에서 구현과 검증은 **다른 서브에이전트**가 맡는다. 구현한 주체가 자기 결과를 합격 판정하지 않는다.
- 한 phase의 구현·검증 루프는 최대 3회다.
- 끝난 작업의 `runs/` 기록은 수정하지 않는다.
- 프로젝트의 `AGENTS.md`에 적힌 제약(보호 브랜치, 설정 파일, 배포 경로, 런타임 등)을 모든 단계에서, 서브에이전트까지 포함해 지킨다.

## 진행 절차

### 0. 준비

1. 사용자 요청에서 작업 내용을 파악하고 `<작업이름>`을 정하라.
2. `git status --short`와 `git branch --show-current`로 작업 트리와 브랜치를 확인하라.
   - 커밋되지 않은 변경이 있으면 이번 작업과 섞일 수 있음을 알리고 진행 여부를 사용자에게 확인하라.
   - 현재 브랜치가 원격 기본 브랜치(`git symbolic-ref --short refs/remotes/origin/HEAD`로 확인)면, 현재 브랜치에서 `<type>/<작업이름의 kebab-case>` 브랜치를 만들어 전환하라. `<type>`은 Conventional Commits type(`feat`, `fix`, `refactor` 등)이다.
   - 현재 브랜치가 기본 브랜치가 아니면, 그 브랜치에서 계속할지 새 브랜치를 분기할지 사용자에게 확인하라.
3. `runs/<YYYYMMDD>_<HHMM>_<작업이름>/`을 만들어라.

### 1~4. 정의와 계획

1. `agentic-requirement`를 호출하라.
2. `agentic-goal`을 호출하라.
3. **체크포인트**: `GOALS.md`의 완료 조건 목록(ID와 검증 방법)을 사용자에게 보여주고 확인을 받아라. 수정 요청이 있으면 Goal Definition 단계 안에서 반영하고 다시 확인받아라.
4. `agentic-architecture`를 호출하라.
5. **체크포인트**: 제안한 코드베이스 변경 형태를 사용자에게 보여주고 승인을 받아라. 사용자가 다른 방향을 원하면 Architecture Proposal 단계 안에서 다시 제안하라.
6. `agentic-planning`을 호출하라.

### 5. Work Loop

`agentic-work-loop`를 호출하라. 이 스킬이 `PLAN.md`의 phase를 순서대로 돌며 phase마다 구현·검증 서브에이전트 루프를 수행한다.

- 어떤 phase가 3회 시도 후에도 불합격이면 `agentic-work-loop`가 멈추고 사용자에게 판단을 요청한다. 그 응답에 따라 이어가거나 중단하라.

### 마무리

1. 단계별 수행 시간과 토큰 사용량을 집계하라. 이후의 커밋·push·PR 생성에 쓰인 시간과 토큰은 포함되지 않는다.
   ```bash
   node .agent/skills/sdd-workflow/scripts/timeline.mjs summary "$TASK_DIR"
   ```
2. 프로젝트 `AGENTS.md`의 Commit · PR 규칙에 따라 커밋 → push → PR 생성을 수행하라. 커밋은 `conventional-commit` 스킬을 호출해 만들고, type은 작업 성격에 맞게(`feat`, `fix`, `refactor` 등) 고른다. 목적이 여럿이면 목적별로 나눠라. `runs/`는 Git에서 제외되므로 커밋하지 않고, PR 본문에서 `runs/` 아래 파일을 링크하지 마라.
   - 미완료로 남은 phase가 있으면 PR 제목 앞에 `[미충족 완료 조건 있음]`을 붙이고 본문에 미충족 `G-xx`를 명시하라.
   - push가 거부되면 강제 push하지 말고 원인을 사용자에게 알려라.

사용자에게 다음을 보고하라.

- phase별 최종 판정과 시도 횟수
- 충족·미충족 완료 조건
- `WORK_LOG.md` 경로와 변경 파일 목록
- `timeline.mjs summary` 출력 요약(총 소요 시간, 토큰 합계)
- 커밋 목록과 PR URL
- 후속 제안(범위 밖이라 구현하지 않은 것, 발견한 문서·코드 불일치)

## 단계 사이의 사용자 보고

각 단계가 끝날 때마다 사용자에게 다음을 짧게 알리고 다음 단계로 넘어가라.

- 끝난 단계 이름 (Work Loop는 phase 번호와 시도 횟수)
- 산출물 경로 (`$TASK_DIR/...`)
- 산출물의 핵심 내용 2~5줄 요약
- 다음 단계

## 중단된 워크플로우 재개

사용자가 진행 중이던 워크플로우를 이어서 하라고 하면 다음 순서로 상태를 복원하라.

1. `runs/` 아래에서 대상 작업 디렉토리를 찾아라. 여러 개면 사용자에게 확인하라.
2. `.timeline.tsv`와 존재하는 산출물을 보고 마지막으로 끝난 단계를 판단하라. `end` 기록이 없는 단계는 끝나지 않은 것으로 보고 그 단계부터 다시 수행하라.
3. `04.work_loop/WORK_LOG.md`의 마지막 phase 섹션으로 현재 phase 번호, 시도 번호, 검증 피드백을 복원하라.
4. `REQUIREMENTS.md`, `GOALS.md`, `ARCHITECTURE_PROPOSAL.md`, `PLAN.md`를 다시 읽어 맥락을 복원한 뒤 이어서 진행하라.
