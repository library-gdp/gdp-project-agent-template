# gdp-project-agent-template

코딩 에이전트(Claude Code, Codex, OpenCode 등)에 공통으로 적용할 규칙을 담은 프로젝트 템플릿.

`.agent/`와 `AGENTS.md`에서 공통 설정을 관리한다. 세 에이전트의 스킬 탐색 경로에
`bootstrap` 진입점을 두어 클론 직후 바로 사용할 수 있다.

앱 로그를 공용 Loki에 연결하려면 에이전트에게 “Docker 로그를 Grafana Alloy로 보내는 방법을 알려줘”라고 요청한다.
[`alloy-setup-guide`](.agent/skills/alloy-setup-guide/SKILL.md)가 로그 전송 인증 여부와 입력 방식을 물으면 해당 환경에 맞게 답한다. 비밀번호는 보내지 않는다.
대화에 나온 `.env`, `compose.yaml`, `config.alloy`의 내용을 파일별로 복사해 저장하고 [환경에 맞춰 바꿀 값](.agent/skills/alloy-setup-guide/references/ALLOY.md#그대로-쓸-부분과-바꿀-값)을 채운다.
스킬은 대화로만 안내하며 파일을 만들거나 명령을 실행하지 않는다.
입력 방식별 설정 예시와 Grafana 조회 절차는 [Grafana Alloy 연동 가이드](.agent/skills/alloy-setup-guide/references/ALLOY.md)에서 확인할 수 있다.

## Setup

### 프로젝트 이름

`bootstrap`은 사용자에게 프로젝트 이름을 물어 루트 [project.json](project.json)의 최상위 `name`에 저장한다.
템플릿 기본값은 `gdp-project-agent-template`이다. [문서 저장소](#문서-저장소)에서 이 값을 그대로 사용하므로
등록된 이름과 대소문자까지 일치해야 한다. 빈 이름, 공백뿐인 이름, `/` 또는 `\`가 포함된 이름은 사용할 수 없다.

`project.json`은 팀 전체가 Git으로 공유한다. 다른 팀원이 이미 설정했다면 표시된 이름을 그대로 유지하면 된다.

### 팀원별 환경 설정

각 팀원은 저장소를 클론한 뒤 `bootstrap`으로 사용할 에이전트를 설정한다. 어느 진입점에서든
여러 대상을 함께 지정할 수 있다. 에이전트를 추가하거나 누락된 링크를 복구할 때도 같은 스킬을 실행한다.

| 실행 환경 | 요청 예시 |
|---|---|
| Claude Code | `/bootstrap Claude Code와 Codex를 설정해 줘` |
| Codex | `$bootstrap Codex만 설정해 줘` |
| OpenCode | `@bootstrap Codex와 OpenCode를 설정해 줘` |

세 진입점과 [공통 지침](.agent/bootstrap/SKILL.md), Bash·PowerShell 스크립트는 설정 후에도
저장소에 유지한다. 생성한 로컬 링크는 [Git과 worktree](#git과-worktree)에서 설명한 방식으로 관리한다.
Claude Code의 `.claude/settings.json` 링크를 만들거나 바꿔야 할 때는 `AGENTS.md`에 따라 사람이
아래 명령으로 Claude Code 설정을 실행한다.

### 링크 스크립트 직접 실행

스크립트를 직접 실행하면 로컬 링크만 설정한다. 이 경우 프로젝트 이름은 `project.json`에서 직접 설정한다.
다음 예시는 프로젝트 루트 기준이다. 스크립트는 자신의 위치에서 루트를 계산하므로 다른 디렉터리에서도
경로를 지정해 실행할 수 있다.

**Linux / macOS**

```bash
bash .agent/bootstrap/scripts/link-agents.sh
```

**Windows PowerShell**

```powershell
.\.agent\bootstrap\scripts\link-agents.ps1
```

### 에이전트 선택

터미널에서 실행하면 세팅할 에이전트를 고르는 체크리스트가 먼저 뜬다. 여러 에이전트를 동시에
선택할 수 있다. 처음에는 모두 선택되어 있으므로 Enter만 누르면 세 에이전트를 모두 세팅한다.

```text
Select the agents to set up (any number):
  Up/Down move  Space toggle  a all/none  Enter confirm  q cancel

  > [x] Claude Code   .claude/, .mcp.json, CLAUDE.md
    [x] Codex         .agents/skills, .codex/rules
    [x] OpenCode      .agents/skills, .opencode/commands, opencode.json
```

| 키 | 동작 |
|---|---|
| `↑` / `↓`, `k` / `j` | 커서 이동 |
| `Space` | 커서 위치의 에이전트 선택·해제 |
| `a` | 전체 선택 / 전체 해제 |
| `Enter` | 확정. 하나도 선택하지 않으면 확정되지 않고 안내 문구를 보여 준다 |
| `q`, `Esc`, `Ctrl-C` | 취소. 아무것도 바꾸지 않고 종료한다 (exit code 1, `Ctrl-C`는 130) |

체크리스트 없이 대상을 지정하려면 옵션을 쓴다. 에이전트 id는 `claude`, `codex`, `opencode`다.

```bash
bash .agent/bootstrap/scripts/link-agents.sh --agents claude,codex   # -a로 줄일 수 있고 여러 번 쓰면 합친다
bash .agent/bootstrap/scripts/link-agents.sh --all
bash .agent/bootstrap/scripts/link-agents.sh --help
```

```powershell
.\.agent\bootstrap\scripts\link-agents.ps1 -Agents claude,codex
.\.agent\bootstrap\scripts\link-agents.ps1 -All
.\.agent\bootstrap\scripts\link-agents.ps1 -Help
```

터미널이 없으면 체크리스트를 띄우지 않고 모든 에이전트를 세팅하며, 출력의 `agents:` 아래에
그 사실을 표시한다. 터미널 판정 기준은 다음과 같다.

- **Bash** — stdin과 stderr가 모두 터미널이고, `TERM`이 설정되어 있으며 `dumb`가 아니어야 한다.
  체크리스트는 stderr에 그리므로 stdout을 리다이렉트해도 체크리스트가 뜨고, stdout에는 아래
  결과만 남는다.
- **PowerShell** — 입력과 출력이 모두 리다이렉트되지 않았고 `-NonInteractive`
  (`--noninteractive`)로 실행하지 않았어야 한다. Linux·macOS의 pwsh에서는 Bash와 같이 `TERM`도
  설정되어 있고 `dumb`가 아니어야 한다. 세션 안의 `*>`·`6>` 리다이렉트는 판정에 영향이 없고,
  체크리스트는 그 경우에도 콘솔에 그린다.

CI, 파이프·리다이렉트, 대부분의 코딩 에이전트 셸이 "터미널 없음"에 해당한다. 반대로
pseudo-terminal을 할당하는 자동화(`docker run -t`, `ssh -t` 등)에서는 체크리스트가 뜬 채 키 입력을
기다리므로 `--all` / `-All` 또는 `--agents` / `-Agents`를 넘긴다.

Bash 스크립트는 macOS 기본 bash 3.2에서도 동작한다.

출력 예시에서 공통 스킬은 하나만 표시했다.

```text
Agent resource setup
  project root: /home/you/gdp-project-agent-template
  agents:       Claude Code, Codex, OpenCode

[OK]     skills       .claude/skills/conventional-commit -> .agent/skills/conventional-commit
[OK]     skills       .agents/skills/conventional-commit -> .agent/skills/conventional-commit
[SKIP]   rules        .agent/rules does not exist
[SKIP]   agents       .agent/agents does not exist
[OK]     commands     .claude/commands -> .agent/commands
[OK]     commands     .opencode/commands -> .agent/commands
[OK]     mcp          .mcp.json -> .agent/mcp.json
[OK]     instructions CLAUDE.md -> AGENTS.md
[OK]     guardrails   .claude/settings.json -> .agent/guardrails/claude-settings.json
[OK]     guardrails   opencode.json -> .agent/guardrails/opencode.json
[OK]     guardrails   .codex/rules/guardrails.rules -> .agent/guardrails/codex.rules

Done.
```

스크립트를 다시 실행하면 정상적인 링크는 유지한다. 다른 에이전트를 추가로 세팅하려면
해당 에이전트를 선택해 실행한다.

### Mapping

링크는 "생성 조건" 열의 에이전트 중 하나 이상을 선택했을 때만 만든다. 아래 `<이름>`은
`.agent/skills/` 바로 아래에서 `SKILL.md`가 있는 각 디렉터리 이름이다.

| Source | Target | 생성 조건 (선택한 에이전트) | 이 경로를 읽는 에이전트 |
|---|---|---|---|
| `.agent/skills/<이름>` | `.claude/skills/<이름>` | Claude Code | Claude Code, opencode |
| `.agent/skills/<이름>` | `.agents/skills/<이름>` | Codex 또는 OpenCode | Codex, opencode |
| `.agent/rules` | `.claude/rules` | Claude Code | Claude Code |
| `.agent/agents` | `.claude/agents` | Claude Code | Claude Code (subagents) |
| `.agent/commands` | `.claude/commands` | Claude Code | Claude Code |
| `.agent/commands` | `.opencode/commands` | OpenCode | opencode |
| `.agent/mcp.json` | `.mcp.json` | Claude Code | Claude Code (project MCP) |
| `AGENTS.md` | `CLAUDE.md` | Claude Code | Claude Code v2.1.277 미만 |
| `.agent/guardrails/claude-settings.json` | `.claude/settings.json` | Claude Code | Claude Code |
| `.agent/guardrails/opencode.json` | `opencode.json` | OpenCode | opencode |
| `.agent/guardrails/codex.rules` | `.codex/rules/guardrails.rules` | Codex | Codex |

대상 `skills`가 실제 디렉터리이면 `bootstrap`과 기존 파일을 보존하면서 공통 스킬별로 링크를 만든다.
새 공통 스킬을 추가하면 `bootstrap`을 다시 실행해 연결한다. 대상 디렉터리가 없거나 이미 링크인 경우에는
기존 방식대로 `skills` 전체를 `.agent/skills`에 연결한다.

리소스를 추가할 때는 두 스크립트의 mapping 테이블에 각각 한 줄만 추가하고, 그 링크가 필요한
에이전트 id를 함께 적는다 (`directory_links()`의 `name|agents|source|target` /
`$DirectoryLinks`의 `Agents`). 에이전트 목록 자체는 Bash의 `agent_ids` 등 배열과
PowerShell의 `$AgentCatalog`에 있다.

Target 경로는 각 에이전트의 공식 탐색 경로를 조사해 정한 것이다.

- **Skills** — Claude Code는 `.claude/skills`, Codex는 `.agents/skills`를 스캔한다. opencode는
  `.opencode/skills`, `.claude/skills`, `.agents/skills`를 모두 스캔하므로 별도 링크가 필요 없다.
  OpenCode만 선택해도 `.agents/skills`를 만들므로 opencode는 항상 스킬을 읽는다.
  세 에이전트 모두 `SKILL.md` + `name`/`description` frontmatter 형식이 같고 symlink를 따른다.
- **Rules / Subagents** — Claude Code 전용 기능이다. `.claude/rules`는 `.md`를 재귀 탐색하며
  `paths` frontmatter로 특정 파일에만 적용할 수 있다. subagent는 `.claude/agents/*.md`다.
- **Commands** — Claude Code는 `.claude/commands`, opencode는 `.opencode/commands`다.
  **Codex는 project-scoped custom prompt를 지원하지 않는다**(user-level `~/.codex/prompts/`만
  지원하며, 해당 기능 자체가 skill로 대체되며 deprecated). 따라서 Codex용 command 링크는 없고,
  Codex에서는 `.agents/skills`로 등록된 스킬이 이름·description으로 트리거된다.
- **CLAUDE.md** — Claude Code v2.1.277부터 `AGENTS.md`를 직접 읽으므로 원래는 불필요하다.
  구버전과 `AGENTS.md`를 읽지 못하는 세션을 위해 링크로만 생성하고 커밋하지 않는다.
  `CLAUDE.md`가 있으면 Claude Code는 그 파일만 읽지만, 링크라 내용이 `AGENTS.md`와 같다.

### MCP 처리

MCP는 다른 리소스와 다르다. Claude Code의 project-scoped MCP 설정은 디렉터리가 아니라
프로젝트 루트의 **단일 파일 `.mcp.json`**이고 형식은 `{"mcpServers": {...}}`다.
`.claude/mcp` 같은 경로는 존재하지 않으므로 만들지 않는다.

정본은 **`.agent/mcp.json`** 단일 파일이고, Claude Code의 `.mcp.json` 형식을 그대로
사용하므로 변환 없이 파일 단위로 링크한다. 서버를 추가할 때는 이 파일만 수정한다.

템플릿에는 문서 검색·업로드와 렌더링 상태 조회를 위한 `docs-hunter`가 기본으로 등록되어 있다.
setup에서 Claude Code를 선택한 뒤, Claude Code를 실행할 셸에서 `DOCS_HUNTER_MCP_URL`에
`/mcp`를 포함한 서버 주소를 설정한다. 아래 예시의 주소는 실제 서버 주소로 바꾼다.

**Linux / macOS**

```bash
export DOCS_HUNTER_MCP_URL="https://example.com/mcp"
```

**Windows PowerShell**

```powershell
$env:DOCS_HUNTER_MCP_URL = "https://example.com/mcp"
```

서버 주소에는 기본값이 없다. [환경변수](https://code.claude.com/docs/en/mcp#environment-variable-expansion-in-mcp-json)를
설정하지 않으면 `claude mcp list`에 누락 경고가 표시되고 `docs-hunter`에 연결할 수 없다.

기본 설정에 stdio 서버를 추가한 예시다.

```json
{
  "mcpServers": {
    "docs-hunter": {
      "type": "http",
      "url": "${DOCS_HUNTER_MCP_URL}"
    },
    "example-stdio": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@example/mcp-server"],
      "env": {}
    }
  }
}
```

`claude mcp add --scope project`로 서버를 추가하면 `.mcp.json`에 쓰는데, 그 경로가 링크라
결과적으로 `.agent/mcp.json`에 기록된다. 의도된 동작이다. Windows에서 hard link로 연결된
경우에는 아래 Windows 참고의 주의사항을 먼저 확인한다.

local scope(`~/.claude.json`, 개인·현재 프로젝트)와 user scope(`~/.claude.json`, 개인·모든
프로젝트)는 홈 디렉터리에 저장되므로 이 파일의 범위를 벗어난다.

### 문서 저장소

[document-storage](.agent/skills/document-storage/SKILL.md)는 프로젝트의 현재 상태를 설명하는 **일반 문서**와
한 번의 실행을 기록하는 **작업별 문서**를 구분한다. 일반 문서는 Git 경로별로 버전을 관리하고 작업별 문서는 실행별로 묶는다.

이 템플릿은 [docs-hunter 사용 지침](.agent/skills/document-storage/references/docs-hunter.md)에 따라
[project.json](project.json)의 `name`으로 프로젝트를 확인한다. 일치하는 프로젝트가 없으면 다른 프로젝트에 저장하지 않는다.
저장소를 사용하려면 에이전트에 `docs-hunter` MCP를 연결하고 대상 프로젝트의 조회·업로드 권한을 갖춰야 한다.
Claude Code 외의 클라이언트는 [클라이언트 설정 안내](https://github.com/library-gdp/docs-hunter/blob/main/client-setup/SETUP.md)를 참고한다.

### SDD 작업별 문서

`sdd-workflow`는 단계별 산출물과 검증 절차를 정의하고 문서 저장과 조회는 `document-storage`에 맡긴다.

- 한 워크플로우를 한 작업으로 묶는다. 작업명에는 `주문 취소 시 재고 복구`처럼 작업 내용만 적는다. 같은 이름의 새 실행은 별도 작업 ID로 구별한다.
- 각 문서는 같은 작업 아래의 단계별 디렉터리에 저장한다. 테스트·리뷰·평가는 회차별 하위 디렉터리에 보관한다.
- 최종 `07.report/REPORT.md`에 단계별 링크와 수행 기록이 담긴다. 중단된 작업은 기존 작업 ID로 이어 간다.

```text
주문 취소 시 재고 복구
├── 00.explore/EXPLORE.md
├── 01.plan/
│   ├── ACCEPTANCE_CRITERIA.md
│   ├── ACCEPTANCE_TEST_PLAN.md
│   └── PLAN.md
├── 02.architecture/
│   ├── SOFTWARE_ARCHITECTURE.md
│   ├── DATA_ARCHITECTURE.md
│   └── FLOW_CHART.md
├── 04.test/iteration-1/TEST_REPORT.md
├── 05.review/iteration-1/REVIEW.md
├── 06.verification_gate/iteration-1/EVALUATION.md
└── 07.report/REPORT.md
```

구현 단계(`03.implementation`)의 산출물은 코드다. 별도 문서 없이 해당 회차의 테스트 보고서에 구현 수행 기록을 포함한다.

[SDD 워크플로우와 문서 목록](.agent/skills/sdd-workflow/SKILL.md)에서 단계별 절차를 확인할 수 있다.

### 안전 동작

- **실제 디렉터리·파일은 절대 덮어쓰지 않는다.** target이 링크가 아닌 실제 데이터면
  `[ERROR]`로 해당 리소스만 실패 처리하고 그대로 남긴다.
- **잘못된 링크는 링크만 교체한다.** 다른 곳을 가리키거나 끊어진 링크는 제거 후 재생성하며,
  링크가 가리키던 데이터에는 영향이 없다. `rm -rf`, `Remove-Item -Recurse`는 사용하지 않는다.
- **리소스는 독립적으로 처리한다.** `.agent/rules`가 없어도 나머지 설정은 정상 진행된다.
- **`.agent` 자체가 없으면** 설정 오류로 보고 non-zero exit code로 종료한다. 체크리스트보다 먼저
  확인하므로 선택을 마친 뒤에 실패하는 일은 없다.
- **선택하지 않은 에이전트의 링크는 건드리지 않는다.** 이전 실행에서 만든 링크도 삭제하지 않는다.
  더 이상 필요 없으면 링크를 직접 지운다(`rm .codex/rules/guardrails.rules`처럼 링크만 지우면
  원본은 남는다). Windows의 directory junction은 `cmd /c rmdir .opencode\commands`로 지우고,
  `Remove-Item -Recurse`는 쓰지 않는다 — junction이 가리키는 원본 내용까지 지울 수 있다.
- Claude Code를 선택했을 때 `.claude/`가 없으면 생성하되 기존 내용은 보존한다.

### Windows 참고

- 디렉터리는 **directory junction**(`New-Item -ItemType Junction`)을 사용한다. 관리자 권한과
  Developer Mode가 모두 필요 없다.
- `.mcp.json`과 `CLAUDE.md`는 단일 파일이라 junction을 쓸 수 없다(junction은 디렉터리만 가리킨다).
  파일 symbolic link를 먼저 시도하고, 실패하면 hard link로 fallback한다. hard link는 NTFS
  동일 볼륨에서 권한 상승 없이 생성된다. **파일 복사 fallback은 없다** — 복사본은 원본 추적이
  조용히 끊기기 때문이다. 둘 다 실패하면 이유와 해결 방법을 출력하고 실패 처리한다.
- hard link 주의: 에디터가 "임시 파일 작성 후 이름 변경" 방식으로 저장하면 hard link가 끊어져
  양쪽 내용이 갈라진다. 스크립트는 재실행 시 내용 해시로 이를 감지해 `[ERROR]`로 알리며,
  어느 쪽이 최신인지 임의로 판단하지 않는다.

### Git과 worktree

팀이 공유할 스킬은 `.agent/skills/`에 추가한다. 각 환경에서 만든 심볼릭 링크, junction, 하드 링크는
[`.gitignore`](.gitignore)로 제외한다. [`.worktreeinclude`](.worktreeinclude)에는 이 중 공통 설정을
참조하는 경로만 지정한다. 개인 설정인 `.claude/settings.local.json`, IDE 설정, `runs/`는 포함하지 않는다.
새 링크 대상을 추가하면 두 파일을 함께 갱신한다.

**새 worktree에서 링크가 누락되면 그 worktree에서 `bootstrap`을 다시 실행한다.** 일반
`git worktree add`는 로컬 링크를 복사하지 않는다. [Codex 앱](https://learn.chatgpt.com/docs/environments/git-worktrees)은
원본 심볼릭 링크를 건너뛰며, [Orca](https://orca.dev/docs/model/orca-yaml)는 직접 지정한 심볼릭 링크의
대상 내용을 복사할 수 있다. 링크 자리에 일반 파일이나 디렉터리가 있으면 스크립트는 덮어쓰지 않는다.
[링크 표](#mapping)의 원본과 비교하고 필요한 변경을 보존한 뒤 충돌을 해소하고 다시 실행한다.

## Git guardrails

에이전트가 다음을 하지 못하도록 각 에이전트의 **tool permission deny rule**로 막는다.

1. 보호 브랜치에 직접 push — 기본값 `dev`, `develop`, `qa`, `stg`, `prod`, `main`, `release`
2. PR merge
3. amend commit / force push (Claude Code만)
4. setting 파일 수정 (Claude Code만)

deny rule은 모델의 판단과 무관하게 harness가 명령을 실행하기 전에 패턴으로 차단하므로
결정론적이다. Claude Code에서는 `bypassPermissions`·`auto` 모드에서도 적용된다.

### 보호 브랜치 변경

정본은 `.agent/guardrails/protected-branches`(한 줄에 하나, `#` 주석)다. 수정 후 생성
스크립트를 실행하고 결과 파일을 함께 커밋한다. Windows에서는 Git Bash로 실행한다.

```bash
./script/generate-guardrails.sh
```

생성기가 출력하는 이전 설정 스크립트 경로 대신 [링크 스크립트 직접 실행](#링크-스크립트-직접-실행)을 참고한다.
생성 결과(`.agent/guardrails/` 아래 3개 파일)는 손으로 고치지 않는다. 다시 생성하면 덮어쓴다.
`release/*`처럼 `*` glob을 쓸 수 있으나 Codex는 literal token만 매칭하므로 glob 항목을 건너뛴다.

### 차단 범위

| 차단 대상 | Claude Code | opencode | Codex |
|---|---|---|---|
| `git push <remote> <보호 브랜치>` (`+b`, `src:b`, `:b`, `refs/heads/b`, flag 포함) | O | O | O (remote는 `origin`·`upstream`, 앞쪽 flag 3개까지) |
| `git -C <dir> push …`, `git -c k=v push …` | O | O | X |
| 대상이 명령에 드러나지 않는 push: `git push`, `git push origin`, `… HEAD`, `… @`, `--all`, `--branches`, `--mirror` | O | O | `HEAD`·`@`·`--all` 등만 O, bare `git push`/`git push origin`은 X |
| `gh api`로 보호 브랜치 ref·contents 갱신, `gh api …/merges` | O | O | X |
| `gh pr merge`, `glab mr merge` | O | O | O |
| `gh api`의 PR merge REST·GraphQL (`pulls/*/merge`, `mergePullRequest`, `enablePullRequestAutoMerge`) | O | O | X |
| MCP의 PR merge tool (`mcp__*__*merge_pull_request*`, `mcp__*__*auto_merge*`) | O | X | X |

대상 브랜치가 명령에 드러나지 않는 push는 현재 브랜치에 따라 보호 브랜치로 갈 수 있지만
패턴으로는 현재 브랜치를 알 수 없다. 그래서 Claude Code·opencode에서는 이런 push를 모두
막고, push는 `git push -u origin <feature-branch>`처럼 대상을 명시하게 한다.

### 한계

permission rule은 에이전트가 쓴 **명령 문자열**을 매칭하므로 같은 동작의 다른 표현까지 막는
보안 경계가 아니다. 다음은 막지 못한다.

- `sh -c '…'`, `/usr/bin/git push …`, 스크립트·Makefile·git alias 안에서의 push
- 따옴표로 감싼 브랜치 이름(`git push origin "main"`), `origin` 외 remote 이름만 쓴 push
- Codex: 위 표에서 X인 항목. prefix rule은 literal token prefix만 매칭하고 명령의 끝을 지정할 수 없다
- opencode: MCP tool 호출

실제 보호는 원격 저장소의 branch protection / ruleset(직접 push 금지, PR 필수)으로 보장하고,
이 guardrail은 에이전트가 그 이전에 멈추도록 하는 1차 방어선으로 쓴다.

### Claude Code guard 훅 (`.agent/hooks/*.mjs`)

Claude Code에서는 deny rule에 더해 `PreToolUse` 훅이 명령을 파싱해 최종 판정한다. 생성되는
`claude-settings.json`에 deny rule과 함께 훅 등록이 들어간다. 훅은 관심사별로 나뉜다.

- `branch-guard.mjs`: 보호 브랜치 push, PR merge, amend commit / force push.
  보호 브랜치 목록은 `.agent/guardrails/protected-branches`에서 읽는다(`*` glob 포함).
  refspec의 destination과, refspec이 없을 때 현재 브랜치·upstream으로 판정하므로
  `git -C . push origin HEAD:main`, 따옴표로 감싼 브랜치 이름 같은 변형도 막는다.
  `gh -R owner/repo pr merge`, merge용 `gh alias`, GraphQL `mergeBranch`도 막는다.
- `setting-file-guard.mjs`: setting 파일 수정. 대상은 `.claude/settings*.json`,
  `~/.claude/settings*.json`, `.agent/guardrails/**`, `.agent/hooks/**`,
  `script/generate-guardrails.sh`다. Edit/Write 도구와 Bash 모두 막는다.
  읽기(`cat`, `jq`, `find`, `node --check`, `cd`, `for` 루프, `git diff`/`log`/`add`/`commit` 등)는
  모두 허용한다. 명령의 한 부분에서 setting 파일을 가리킨 뒤 다른 부분이 이름 없이 건드릴 수
  있는 형태(`cd`, `for`, `$(...)`, `xargs`, 변수 대입)는 명령 전체가 읽기여야 통과한다.
  생성 스크립트 실행도 setting 파일을 다시 쓰므로 막는다.
- `lib/common.mjs`: 두 훅이 공유하는 입력 파싱·명령 토큰화 유틸리티.

훅은 Node.js(`node`)로 실행되며 npm 의존성이 없다. `node`가 없으면 에러 없이
경고(`[guard] Node.js를 찾을 수 없어 guard 훅을 건너뜁니다...`)만 표시하고 deny rule만 적용된다.
에이전트는 이 규칙 자체를 바꿀 수 없으므로, 보호 브랜치·훅 변경과 생성 스크립트 실행은 사람이 한다.

### 에이전트별 주의

- **Claude Code** — `.claude/settings.json`은 생성 파일로 가는 링크다. 개인 permission은
  `.claude/settings.local.json`에 둔다. `/permissions`에서 project 설정에 rule을 추가하면 링크를
  따라 생성 파일이 바뀌고 다음 생성 때 사라진다.
- **opencode** — 마지막으로 매칭된 rule이 이긴다. 다른 설정에서 더 넓은 `allow`를 이 rule들보다
  뒤에 추가하면 deny가 무력화된다.
- **Codex** — project의 `.codex/` layer는 **신뢰된 프로젝트**에서만 로드된다. 처음 실행할 때
  프로젝트를 trust해야 `.codex/rules/guardrails.rules`가 적용된다. 확인:
  `codex execpolicy check --rules .codex/rules/guardrails.rules git push origin main`
  → `"decision": "forbidden"`.

## 구조

```text
AGENTS.md                                 # 모든 에이전트 공통 진입점 (committed)
project.json                              # 프로젝트 이름의 정본 (name)
.worktreeinclude                          # 새 worktree에 전달할 로컬 링크 경로
.claude/skills/bootstrap/SKILL.md         # Claude Code 진입점
.agents/skills/bootstrap/SKILL.md         # Codex 진입점
.opencode/skills/bootstrap/SKILL.md       # OpenCode 진입점
.agent/                                   # 벤더 중립 정본 (committed)
  skills/document-storage/
    SKILL.md                              # 일반 문서와 작업별 문서의 저장·조회
    references/docs-hunter.md             # 프로젝트 이름 확인 및 MCP 사용 절차
  skills/alloy-setup-guide/
    SKILL.md                              # Grafana Alloy 설정을 대화로 안내
    references/ALLOY.md                   # 입력 방식별 설정 예시와 Grafana 수집 확인 절차
  skills/project-documentation/
    SKILL.md                              # 문서화 Rule 정본
    references/document-types.md          # 문서 9종별 판정 기준
  skills/multi-agent-phase-workflow/SKILL.md # Phase별 병렬 구현·독립 검증·PR 생성
  skills/sdd-workflow/
    SKILL.md                              # SDD 워크플로우 진입점 (단계 스킬을 순서대로 호출)
    scripts/timeline.mjs                  # 단계별 시간·토큰 측정과 문서의 수행 기록 집계
  skills/sdd-<stage>/SKILL.md             # SDD 단계 스킬 8종 (explore ~ report)
  skills/conventional-commit/SKILL.md     # Conventional Commits 커밋 (sdd-report가 호출)
  bootstrap/                              # 프로젝트 이름과 팀원별 로컬 환경 설정
    SKILL.md                              # project.json 초기화 및 링크 설정·검증 지침
    scripts/link-agents.sh                # Linux / macOS
    scripts/link-agents.ps1               # Windows PowerShell
  commands/doc-sync.md                    # /doc-sync
  mcp.json                                # MCP 설정 정본 (docs-hunter 기본 등록)
  guardrails/
    protected-branches                    # 보호 브랜치 목록 정본
    claude-settings.json                  # 생성됨: Claude Code permission
    opencode.json                         # 생성됨: opencode permission
    codex.rules                           # 생성됨: Codex execpolicy rule
  hooks/
    branch-guard.mjs                      # Claude Code 훅: 보호 브랜치·PR merge·amend/force push
    setting-file-guard.mjs                # Claude Code 훅: setting 파일 수정 차단
    lib/common.mjs                        # guard 훅 공용 유틸리티
script/
  generate-guardrails.sh                  # guardrail permission 파일 생성
```

