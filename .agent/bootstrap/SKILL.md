---
name: bootstrap
description: 템플릿에서 생성한 프로젝트의 Claude Code, Codex, OpenCode 환경을 처음 설정하고 검증한 뒤 일회성 스킬과 스크립트를 정리한다.
---

# 프로젝트 최초 초기화

사용자가 이 템플릿으로 만든 프로젝트의 최초 설정을 요청했을 때 수행한다. 템플릿 자체의 개발·검토나 개인 환경의 링크 복구에는 적용하지 않는다.

## 대상 확인과 실행

1. `.agent/bootstrap/`에서 두 단계 위인 프로젝트 루트에서 작업한다. `AGENTS.md`와 `.agent/skills/`를 확인하고 초기화가 성공하면 아래 여섯 파일을 제거한다는 점을 알린다.
2. 사용자가 선택한 대상(`claude`, `codex`, `opencode`)을 사용한다. 지정하지 않았다면 사용할 에이전트를 물어본다. 호출한 에이전트로 대상을 한정하지 않는다.
3. `AGENTS.md`의 보호 경로를 수정하지 않는다. Claude Code를 선택했고 `.claude/settings.json` 링크 생성·교체가 필요하면 에이전트가 실행하는 목록에서 `claude`를 뺀다. 사용자에게 아래 명령의 대상을 `--agents claude` 또는 `-Agents claude`로 바꿔 직접 실행하도록 안내한다. 다른 대상은 계속 설정하고 Claude Code 설정까지 확인한 뒤 정리한다.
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
- 취소, 실패, 필수 링크 누락 또는 미검증 항목이 있으면 **초기화 파일을 모두 보존**하고 원인과 재시도 방법을 알린다.

## 성공 후 에이전트가 직접 삭제

선택한 대상이 모두 검증되면 사용하지 않은 에이전트의 진입점까지 포함해 다음 여섯 파일만 직접 삭제한다. 초기화 스크립트에 삭제를 맡기거나 다른 스크립트를 작성·실행하지 않는다. 인라인 스크립트, 일괄 삭제, 재귀 삭제도 사용하지 않는다.

- `.claude/skills/bootstrap/SKILL.md`
- `.agents/skills/bootstrap/SKILL.md`
- `.opencode/skills/bootstrap/SKILL.md`
- `.agent/bootstrap/scripts/link-agents.sh`
- `.agent/bootstrap/scripts/link-agents.ps1`
- `.agent/bootstrap/SKILL.md`

삭제 전에 여섯 경로가 모두 이 프로젝트의 원본 파일인지 확인한다. 경로 중간의 심볼릭 링크나 junction을 따라가거나 사용자 변경을 지우지 않는다. 대상이 불확실하면 삭제를 시작하지 말고 해당 경로를 보고한다.

파일 편집 도구의 삭제 기능이나 개별 파일 삭제 명령으로 하나씩 제거한다. 위 파일이 있던 `scripts`와 `bootstrap` 디렉터리만 비었을 때 직접 제거한다. 상위 `skills` 디렉터리, 공통 스킬, 생성한 링크, 가드레일과 사용자 파일은 보존한다.

끝으로 여섯 파일이 사라졌고 설정한 링크가 여전히 유효한지 확인한다. 설정한 대상, 삭제 결과와 남은 문제를 보고한다.
