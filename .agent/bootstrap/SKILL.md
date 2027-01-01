---
name: bootstrap
description: 현재 클론이나 worktree에서 Claude Code, Codex, OpenCode의 공통 리소스 링크를 설정하고 검증한다. 에이전트를 추가하거나 누락된 링크를 복구할 때도 사용한다.
---

# 로컬 에이전트 환경 설정

팀원마다 자신의 클론에서 실행한다. 새 worktree에 링크가 없거나 공통 스킬이 추가되면 다시 실행할 수 있다.
세 에이전트의 `bootstrap` 진입점과 `.agent/bootstrap/`의 공통 지침·스크립트는 Git으로 공유하므로 실행 결과와 관계없이 유지한다.

## 대상 확인과 실행

1. 현재 클론 또는 worktree의 루트에서 `AGENTS.md`와 `.agent/skills/`를 확인한다. 해당 루트의 스크립트를 사용한다.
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

- 종료 코드가 0이고 `[ERROR]`가 없는지 확인한다. 선택한 대상별로 실행한 스크립트의 매핑과 실제 링크를 대조한다. `.agent/rules`와 `.agent/agents`는 원본이 없는 경우에만 건너뛸 수 있다.
- 실제 `skills` 디렉터리에서는 각 공통 스킬의 링크가 `.agent/skills/<이름>`을 가리키고 `SKILL.md`를 읽을 수 있어야 한다. 디렉터리 전체가 링크라면 그 대상이 `.agent/skills`인지 확인한다.
- `.worktreeinclude`로 전달된 항목도 현재 worktree의 원본을 가리키는지 확인한다. 링크 자리에 일반 파일이나 실제 디렉터리가 있으면 그대로 보존하고, 충돌 경로와 비교할 원본을 알린다.
- 설정한 대상과 검증 결과를 보고한다. 실패했거나 확인하지 못한 항목은 원인과 재실행 방법을 알린다. 생성된 로컬 링크는 커밋하지 않는다.
