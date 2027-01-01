---
name: bootstrap
description: 사용자가 지정한 프로젝트 이름으로 루트 project.json을 초기화하고 현재 클론이나 worktree에서 Claude Code, Codex, OpenCode의 공통 리소스 링크를 설정·검증한다. 에이전트를 추가하거나 누락된 링크를 복구할 때도 사용한다.
---

# 프로젝트 이름과 로컬 에이전트 환경 설정

팀원마다 자신의 클론에서 실행한다. 새 worktree에 링크가 없거나 공통 스킬이 추가되면 다시 실행할 수 있다.
세 에이전트의 `bootstrap` 진입점과 `.agent/bootstrap/`의 공통 지침·스크립트는 Git으로 공유하므로 실행 결과와 관계없이 유지한다.

## 프로젝트 이름 확인과 초기화

1. 현재 클론 또는 worktree의 루트에서 `AGENTS.md`와 [project.json](../../project.json)을 읽는다. 프로젝트 이름은 최상위 `name`에 저장하며 팀 전체가 Git으로 공유한다.
2. 사용자가 이번 요청에서 이름을 지정하지 않았다면 **“프로젝트 이름은 무엇인가요? docs-hunter를 사용한다면 등록된 이름과 대소문자까지 맞춰 주세요.”**라고 묻고 답을 기다린다. 기존 이름이 있으면 보여 주고 그대로 유지할 수 있게 한다. 템플릿 값 `gdp-project-agent-template`을 자동으로 채택하거나 폴더명, Git 원격 주소, 브랜치명으로 추측하지 않는다. 대상 에이전트도 미정이면 함께 묻는다.
3. [문서 저장소의 이름 규칙](../skills/document-storage/references/docs-hunter.md#프로젝트-확인)에 따라 문자열만 허용한다. 빈 이름, 공백뿐인 이름, `/` 또는 `\`가 포함된 이름은 다시 묻는다. 답을 받지 못하거나 사용자가 취소하면 파일을 변경하지 않는다.
4. 확인한 이름을 대소문자 그대로 `name`에 쓴다. 파일이 없으면 `name`을 담은 JSON 객체로 생성한다. 기존 객체의 다른 속성은 보존하고, 이름이 같으면 다시 쓰지 않는다. 기존 파일이 유효한 JSON 객체가 아니면 덮어쓰지 말고 오류를 알린다.

## 로컬 링크 설정

1. 현재 루트의 `.agent/skills/`를 확인한다. 아래 스크립트는 로컬 링크만 설정한다.
2. 사용자가 선택한 대상(`claude`, `codex`, `opencode`)을 사용한다. 지정하지 않았다면 사용할 에이전트를 물어본다. 호출한 에이전트로 대상을 한정하지 않는다.
3. `AGENTS.md`의 보호 경로를 수정하지 않는다. Claude Code를 선택했고 `.claude/settings.json` 링크 생성·교체가 필요하면 에이전트가 실행하는 목록에서 `claude`를 뺀다. 사용자에게 아래 명령의 대상을 `--agents claude` 또는 `-Agents claude`로 바꿔 직접 실행하도록 안내한다. 다른 대상은 계속 설정한다.
4. 직접 설정할 대상이 있으면 운영체제에 맞는 명령 하나를 실행한다. 예시의 `codex,opencode`를 해당 목록으로 바꾼다. 대상을 생략하면 비대화형 환경에서 전체가 선택될 수 있다.

   **Linux / macOS**

   ```bash
   bash .agent/bootstrap/scripts/link-agents.sh --agents codex,opencode
   ```

   **Windows PowerShell**

   ```powershell
   .\.agent\bootstrap\scripts\link-agents.ps1 -Agents codex,opencode
   ```

## 검증

- 루트 `project.json`을 다시 읽고 최상위 `name`이 사용자가 확인한 이름과 정확히 일치하는지 확인한다.
- 종료 코드가 0이고 `[ERROR]`가 없는지 확인한다. 선택한 대상별로 실행한 스크립트의 매핑과 실제 링크를 대조한다. `.agent/rules`와 `.agent/agents`는 원본이 없는 경우에만 건너뛸 수 있다.
- 실제 `skills` 디렉터리에서는 각 공통 스킬의 링크가 `.agent/skills/<이름>`을 가리키고 `SKILL.md`를 읽을 수 있어야 한다. 디렉터리 전체가 링크라면 그 대상이 `.agent/skills`인지 확인한다.
- `.worktreeinclude`로 전달된 항목도 현재 worktree의 원본을 가리키는지 확인한다. 링크 자리에 일반 파일이나 실제 디렉터리가 있으면 그대로 보존하고, 충돌 경로와 비교할 원본을 알린다.
- 프로젝트 이름과 `project.json` 변경 여부, 설정한 에이전트와 검증 결과를 보고한다. 실패했거나 확인하지 못한 항목은 원인과 재실행 방법을 알린다. 생성된 로컬 링크는 커밋하지 않는다.
