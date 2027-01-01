# 외부 서비스 로그를 Grafana Alloy로 보내기

앱 서버에서 **한 서비스의 로그**를 공용 Loki로 보내고 Grafana에서 확인하세요.
앱이 파일에 로그를 쓰면 [파일 입력](#파일-로그)을, Docker가 표준 출력과 오류를 수집하면
[Docker 입력](#docker-표준-출력과-표준-오류)을 선택하세요. 같은 로그에는 입력 하나만 사용하세요.

## 1. 전송과 조회에 필요한 정보

관리자에게 Loki의 전체 HTTPS 전송 주소와 **로그를 보낼 때 필요한 인증 방식**을 확인하세요.

| 전송 인증 | 준비할 항목 |
|---|---|
| 비활성화 | 허용된 전송 주소만 준비하세요. 수집 계정과 비밀번호 파일은 필요 없습니다. |
| 활성화 — Basic 인증 | 전송 주소와 수집 전용 계정명, 비밀번호 파일을 준비하세요. Grafana 로그인 계정은 사용하지 마세요. |
| 다른 방식 또는 모름 | 관리자에게 사용할 인증 방식과 필요한 설정을 확인하세요. 임의로 인증을 생략하지 마세요. |

[Loki의 `auth_enabled`](https://grafana.com/docs/loki/latest/operations/authentication/) 값만 알고 있다면 전송 주소의 Basic 인증 여부를 따로 확인하세요.
`false`이면 테넌트 ID를 생략하세요. `true`이면 Alloy에 [테넌트 ID](#테넌트-id를-직접-지정할-때)를 입력해야 하는지 관리자에게 물어보세요.
예를 들어 [loki-monitoring의 외부 전송 주소](https://github.com/library-gdp/loki-monitoring/blob/main/ALLOY.md)에는 Basic 인증을 사용하고 테넌트 ID는 생략합니다.

앱 서버에서 전송 주소의 DNS 조회, HTTPS 연결, 인증서 신뢰, 시스템 시각 동기화를 확인하세요.
조회자 PC에는 [SSH 접속 정보](#내-pc에서-ssh-터널로-조회하기), Grafana 게시 포트와 조회 계정(Viewer)을 준비하세요.

### 그대로 쓸 부분과 바꿀 값

앱 서버의 Alloy 전용 디렉터리에 대화에서 받은 코드 블록을 파일별로 복사해 저장하세요.
한 서비스에 새로 설정한다면 **환경별 값은 `.env`에 채우고 완성된 `compose.yaml`과 `config.alloy`는 그대로 저장하세요.**

- **`.env`** — 변수 이름을 유지하고 `=` 오른쪽에 실제 값을 넣으세요. 전송 주소는 관리자에게 확인하고 네 라벨 값은 [배포 환경과 서비스 정의](#2-앱-서버-환경-변수와-비밀번호)에 맞추세요.
- **`compose.yaml`** — `${...}` 표현식, 실행 명령, 컨테이너 안의 경로와 `alloy-data` 볼륨을 유지하세요. 이미지나 호스트 경로가 다르면 [선택 변수](#선택-변수)를 조정하세요.
- **`config.alloy`** — `app`과 `shared` 이름, `sys.env(...)` 표현식, `forward_to`, `labelkeep`과 네 라벨 이름은 그대로 두세요. 주소나 라벨 값을 이 파일에 직접 넣지 마세요.

아래에서 해당하는 행만 확인하세요. 입력 방식이나 인증 방식이 바뀌면 에이전트에게 바뀐 조건에 맞춰 세 파일의 전체 내용을 다시 요청하세요.

| 환경 | `.env`에 지정할 값 | `config.alloy`에서 확인하고 그대로 둘 부분 |
|---|---|---|
| 공통 | `LOKI_PUSH_URL`, `LOG_ENVIRONMENT`, `LOG_PROJECT`, `LOG_SERVICE_NAME`, `LOG_HOST` | `url = sys.env("LOKI_PUSH_URL")`과 라벨 이름 `environment`, `project`, `service_name`, `host` |
| 파일 로그 | 기본값과 다르면 `LOG_DIR`, `LOG_FILE`, `LOG_TAIL_FROM_END` | `loki.source.file`의 `/var/log/app/`과 `sys.env("LOG_FILE")` |
| Docker 로그 | 실제 Compose 이름이나 소켓 경로가 다르면 `DOCKER_PROJECT`, `DOCKER_SERVICE`, `DOCKER_SOCKET` | `discovery.docker`, `loki.source.docker`와 `unix:///var/run/docker.sock` |
| 전송 인증 비활성화 | 계정과 비밀번호 설정 생략 | `basic_auth`가 없는 `loki.write` |
| Basic 인증 | `PUSH_USER`와 필요할 때만 `PUSH_PASSWORD_FILE` | `basic_auth`의 `password_file = "/run/secrets/push-password"` |
| 테넌트 ID 직접 지정 | 관리자가 발급한 `LOKI_TENANT_ID` | `tenant_id = sys.env("LOKI_TENANT_ID")` |
| 사설 CA 사용 | 인증서의 호스트 경로 `LOKI_CA_FILE` | `tls_config`의 `/etc/alloy/ca.crt` |

예를 들어 앱 서버의 로그 파일이 `/srv/orders/logs/api.log`라면 `.env`에 `LOG_DIR=/srv/orders/logs`와 `LOG_FILE=api.log`를 각각 한 줄씩 넣으세요.
`config.alloy`의 `/var/log/app/`은 바꾸지 마세요.

2~4절의 기본 예시는 **파일 로그와 전송 인증 비활성화**를 기준으로 합니다.
대화에서 환경에 맞는 전체 내용을 받았다면 조건별 설정을 다시 추가할 필요가 없습니다.
`.env`를 채우고 해당 환경에 필요한 [비밀번호 파일](#전송-인증에-맞춰-준비하기)과 인증서를 준비한 뒤 [설정 검사](#5-설정-검사와-실행)로 넘어가세요.

## 2. 앱 서버 환경 변수와 비밀번호

앱 서버에 Alloy 전용 디렉터리를 만들고 `.env`에 아래 **공통 필수 값 다섯 개**를 채우세요.

```dotenv
LOKI_PUSH_URL=
LOG_ENVIRONMENT=
LOG_PROJECT=
LOG_SERVICE_NAME=
LOG_HOST=
```

| 필수 변수 | 값 선택 기준 |
|---|---|
| `LOKI_PUSH_URL` | 승인된 전체 HTTPS URL. 필요하면 포트를 포함하고 `/loki/api/v1/push`로 끝냅니다. 뒤에 슬래시나 쿼리를 붙이지 않습니다. |
| `LOG_ENVIRONMENT` | `environment` 라벨. 앱이 배포된 환경 |
| `LOG_PROJECT` | `project` 라벨. 조직 내 프로젝트 식별자 |
| `LOG_SERVICE_NAME` | `service_name` 라벨. 프로젝트의 서비스 정의에 명시된 `name` |
| `LOG_HOST` | `host` 라벨. 배포 설정에 정의된 서버별 고유 `host` 식별자. 컨테이너를 교체해도 유지합니다. |

### 전송 인증에 맞춰 준비하기

**인증 비활성화** — `PUSH_USER`, `PUSH_PASSWORD`, `PUSH_PASSWORD_FILE`을 모두 생략하세요. 비밀번호 파일을 만들지 마세요.

**Basic 인증 활성화** — 다음 두 가지를 준비하세요.

1. `.env`에 `PUSH_USER=`를 추가하고 수집 전용 계정명을 채우세요.
2. 수집 비밀번호 한 줄을 앱 서버의 `./secrets/push-password`에 저장하세요. `secrets/`는 권한을 `700`으로, 파일은 `600`으로 두고 Alloy가 읽을 수 있는지 확인하세요.
   이미 다른 경로에 파일이 있다면 `.env`에 `PUSH_PASSWORD_FILE=`을 추가하고 해당 경로를 지정하세요. `.env`에 `PUSH_PASSWORD`로 비밀번호를 넣지 마세요.

비밀번호는 대화에 공유하지 마세요. `.env`, 비밀번호 파일과 로그는 Git 추적에서 제외하고 토큰과 개인정보는 로그에 남기기 전에 마스킹하세요.

### 선택 변수

기본값이 환경과 다른 항목만 같은 `.env`에 추가하세요.

| 적용 대상 | 선택 변수 | 기본값 | 용도 |
|---|---|---|---|
| 공통 | `ALLOY_IMAGE` | `grafana/alloy:v1.23.0` | 레지스트리와 태그를 포함한 Alloy 이미지 |
| Basic 인증 | `PUSH_PASSWORD_FILE` | `./secrets/push-password` | 앱 서버에 있는 수집 비밀번호 파일 경로 |
| 파일 | `LOG_DIR` | `./logs` | 앱이 로그를 쓰는 호스트 디렉터리 |
| 파일 | `LOG_FILE` | `app.log` | `LOG_DIR` 안의 파일명 |
| 파일 | `LOG_TAIL_FROM_END` | `true` | 읽기 위치가 없을 때 파일 끝에서 시작합니다. 처음부터 읽으려면 `false`로 설정합니다. |
| Docker | `DOCKER_PROJECT` | `LOG_PROJECT` 값 | 앱의 실제 Compose 프로젝트명 |
| Docker | `DOCKER_SERVICE` | `LOG_SERVICE_NAME` 값 | 앱의 실제 Compose 서비스명 |
| Docker | `DOCKER_SOCKET` | `/var/run/docker.sock` | 호스트의 Docker 소켓 경로 |
| 사설 CA | `LOKI_CA_FILE` | 없음 | [사설 CA 설정](#사설-ca를-사용할-때)을 추가할 때 필요한 호스트 인증서 경로 |

## 3. Alloy 실행 환경

아래 내용을 `.env`와 같은 디렉터리에 `compose.yaml`로 저장하세요. **인증 비활성화**라면 계정이나 비밀번호 설정을 추가하지 마세요.
**Basic 인증**을 사용한다면 [계정과 비밀번호 설정](#basic-인증을-사용할-때)을 추가하세요.
기본 구성은 파일 입력입니다. Docker 입력을 선택했다면 [아래 절차](#docker-표준-출력과-표준-오류)에 따라 마운트 한 줄을 교체하세요.

```yaml
services:
  alloy:
    image: ${ALLOY_IMAGE:-grafana/alloy:v1.23.0}
    restart: unless-stopped
    command:
      - run
      - --disable-reporting
      - --storage.path=/var/lib/alloy/data
      - /etc/alloy/config.alloy
    environment:
      LOKI_PUSH_URL: ${LOKI_PUSH_URL:?LOKI_PUSH_URL is required}
      LOG_ENVIRONMENT: ${LOG_ENVIRONMENT:?LOG_ENVIRONMENT is required}
      LOG_PROJECT: ${LOG_PROJECT:?LOG_PROJECT is required}
      LOG_SERVICE_NAME: ${LOG_SERVICE_NAME:?LOG_SERVICE_NAME is required}
      LOG_HOST: ${LOG_HOST:?LOG_HOST is required}
      LOG_FILE: ${LOG_FILE:-app.log}
      LOG_TAIL_FROM_END: ${LOG_TAIL_FROM_END:-true}
      DOCKER_PROJECT: ${DOCKER_PROJECT:-${LOG_PROJECT}}
      DOCKER_SERVICE: ${DOCKER_SERVICE:-${LOG_SERVICE_NAME}}
    volumes:
      - ./config.alloy:/etc/alloy/config.alloy:ro
      - "${LOG_DIR:-./logs}:/var/log/app:ro"
      - alloy-data:/var/lib/alloy/data

volumes:
  alloy-data:
```

재배포할 때도 `alloy-data` 볼륨을 유지하세요.

### Basic 인증을 사용할 때

위 `compose.yaml`의 기존 `services.alloy.environment`에 `PUSH_USER`를 추가하세요.
`services.alloy` 안과 파일 최상위에 각각 [`secrets`](https://docs.docker.com/compose/how-tos/use-secrets/)를 추가하세요.
기존 `services`, `alloy`, `environment` 키를 중복해서 작성하지 마세요.

```yaml
services:
  alloy:
    environment:
      PUSH_USER: ${PUSH_USER:?PUSH_USER is required}
    secrets:
      - push-password

secrets:
  push-password:
    file: ${PUSH_PASSWORD_FILE:-./secrets/push-password}
```

## 4. 로그 수집과 전송 설정

`compose.yaml`과 같은 디렉터리에 `config.alloy`를 저장하세요. 같은 로그에는 **입력 하나**와 **전송 설정 하나**만 사용하세요.
네 라벨을 유지하고 요청 ID와 작업 ID는 로그 본문에 남기세요.
이미 Alloy를 운영 중이면 기존 수집 대상과 `forward_to`를 먼저 확인하세요.
기존 구성에 추가할 때는 선택한 입력에 필요한 `environment` 설정도 함께 옮기세요.

### 파일 로그

아래는 [파일 입력](https://grafana.com/docs/alloy/latest/reference/components/loki/loki.source.file/)을 사용하고 전송 인증이 꺼져 있을 때의 **`config.alloy` 전체 내용**입니다.
`LOG_DIR`와 `LOG_FILE`이 실제 경로와 일치하고 각 로그가 줄바꿈으로 끝나는지 확인하세요.
Basic 인증을 사용하면 마지막 `loki.write`만 [인증용 설정](#basic-인증으로-전송할-때)으로 교체하세요.

```alloy
loki.source.file "app" {
	targets = [{
		__path__     = "/var/log/app/" + sys.env("LOG_FILE"),
		environment  = sys.env("LOG_ENVIRONMENT"),
		project      = sys.env("LOG_PROJECT"),
		service_name = sys.env("LOG_SERVICE_NAME"),
		host         = sys.env("LOG_HOST"),
	}]
	tail_from_end = sys.env("LOG_TAIL_FROM_END") != "false"
	forward_to    = [loki.relabel.shared.receiver]
}

loki.relabel "shared" {
	rule {
		action = "labelkeep"
		regex  = "environment|project|service_name|host"
	}
	forward_to = [loki.write.shared.receiver]
}

loki.write "shared" {
	endpoint {
		url = sys.env("LOKI_PUSH_URL")
	}
}
```

### Docker 표준 출력과 표준 오류

앱의 Compose 디렉터리에서 `docker compose ps --format '{{.Project}} {{.Service}}'`로 프로젝트명과 서비스명을 확인하세요.
현재 셸의 `DOCKER_SERVICE`에 대상 서비스명을 설정한 뒤 해당 서비스의 로그가 보이는지 확인합니다.

```sh
docker compose logs --tail=50 "${DOCKER_SERVICE:?DOCKER_SERVICE is required}"
```

1. 실제 Compose 이름이 라벨과 다르면 Alloy용 `.env`의 `DOCKER_PROJECT`와 `DOCKER_SERVICE`로 검색 조건만 조정하세요. 대시보드에는 `LOG_PROJECT`와 `LOG_SERVICE_NAME`이 표시됩니다.
2. Alloy의 `compose.yaml`에서 `/var/log/app`을 마운트하는 한 줄을 `- "${DOCKER_SOCKET:-/var/run/docker.sock}:/var/run/docker.sock:ro"`로 교체합니다.
   **`:ro`로 마운트해도 [Docker 데몬 제어 권한](https://docs.docker.com/engine/security/#docker-daemon-attack-surface)이 생깁니다.** 소켓 접근이 허용되지 않으면 파일 입력을 사용하세요.
3. 위 `config.alloy`에서 `loki.source.file` 블록을 아래 두 블록으로 교체하세요. `loki.relabel`과 선택한 인증 방식의 `loki.write`는 유지하세요.

```alloy
discovery.docker "app" {
	host = "unix:///var/run/docker.sock"

	filter {
		name   = "label"
		values = [
			"com.docker.compose.project=" + sys.env("DOCKER_PROJECT"),
			"com.docker.compose.service=" + sys.env("DOCKER_SERVICE"),
		]
	}
}

loki.source.docker "app" {
	host    = "unix:///var/run/docker.sock"
	targets = discovery.docker.app.targets
	labels  = {
		environment  = sys.env("LOG_ENVIRONMENT"),
		project      = sys.env("LOG_PROJECT"),
		service_name = sys.env("LOG_SERVICE_NAME"),
		host         = sys.env("LOG_HOST"),
	}
	forward_to = [loki.relabel.shared.receiver]
}
```

여러 서비스를 수집할 때는 서비스마다 컴포넌트 이름, 검색 조건과 `service_name`을 구분하고 같은 `loki.relabel.shared.receiver`로 전달하세요.

### Basic 인증으로 전송할 때

Basic 인증을 사용한다면 입력 방식에 관계없이 기존 [`loki.write`](https://grafana.com/docs/alloy/latest/reference/components/loki/loki.write/) 블록 전체를 아래 내용으로 교체하세요.
인증이 꺼져 있으면 이 단계를 건너뛰세요.

```alloy
loki.write "shared" {
	endpoint {
		url = sys.env("LOKI_PUSH_URL")

		basic_auth {
			username      = sys.env("PUSH_USER")
			password_file = "/run/secrets/push-password"
		}
	}
}
```

### 테넌트 ID를 직접 지정할 때

관리자가 Alloy에서 테넌트 ID를 보내도록 안내한 경우에만 다음 세 곳에 추가하세요.
프록시가 대신 지정하거나 `auth_enabled: false`인 경우에는 이 단계를 건너뛰세요.

1. `.env`에 `LOKI_TENANT_ID=`를 추가하고 발급받은 ID를 채우세요.
2. `compose.yaml`의 `services.alloy.environment`에 `LOKI_TENANT_ID: ${LOKI_TENANT_ID:?LOKI_TENANT_ID is required}`를 추가하세요.
3. 선택한 `loki.write`의 `endpoint`에서 `url` 다음 줄에 `tenant_id = sys.env("LOKI_TENANT_ID")`를 추가하세요.

### 사설 CA를 사용할 때

사설 CA가 필요한 경우에만 `LOKI_CA_FILE`을 설정하고 `compose.yaml`의 `services.alloy.volumes`에
`- "${LOKI_CA_FILE:?LOKI_CA_FILE is required}:/etc/alloy/ca.crt:ro"`를 추가합니다.
선택한 `loki.write`의 `endpoint` 안에 `tls_config { ca_file = "/etc/alloy/ca.crt" }`를 추가하세요.

## 5. 설정 검사와 실행

앱 서버의 **Alloy 전용 디렉터리**에서 실행하세요. 파일 입력을 선택했다면 `LOG_DIR`에 `LOG_FILE`이 있는지,
Alloy에 읽기 권한이 있는지 확인합니다. 빈 테스트 환경에서는 이 경로에 빈 파일을 먼저 만들어 두세요.

```sh
docker compose config --quiet
docker compose run --rm --no-deps alloy validate /etc/alloy/config.alloy
```

두 검사가 모두 통과하면 Alloy를 실행합니다. 설정 파일, 환경 변수나 비밀번호를 변경할 때도 다시 검사하고 컨테이너를 재생성하세요.

```sh
docker compose up -d --force-recreate alloy
docker compose ps
docker compose logs --tail=100 alloy
```

실제 수집 여부는 새 로그를 Grafana에서 찾아 확인하세요.

## 6. Grafana에서 수집 확인

### 앱 서버에서 테스트 로그 남기기

**파일 입력**은 Alloy 로그에서 `start tailing file`과 대상 경로를 확인한 뒤 새 줄을 남깁니다.
테스트 환경에서는 아래 명령으로 한 줄을 추가하세요. `jq`가 필요합니다.
운영 환경에서는 앱에 테스트 요청을 보내 로그를 남기세요.

```sh
marker="alloy-check-$(date +%s)"
log_file=$(docker compose config --format json | jq -er '
  .services.alloy |
  (.volumes[] | select(.target == "/var/log/app").source) + "/" + .environment.LOG_FILE
') &&
printf '{"message":"%s"}\n' "$marker" >> "$log_file" &&
printf '%s\n' "$marker"
```

**Docker 입력**은 Alloy 로그에서 `starting tailing container`를 확인한 뒤 앱에 요청을 보내 고유한 요청 ID를 남깁니다.
앱의 Compose 디렉터리에서 [대상 서비스의 로그](#docker-표준-출력과-표준-오류)에 같은 ID가 보이는지 확인하세요.

### 내 PC에서 SSH 터널로 조회하기

**조회자 PC의 셸**에 다음 환경 변수를 설정하세요. 중앙 관리자는 중앙 서버에서 `docker compose port grafana 3000`으로
루프백에 게시된 포트를 확인할 수 있습니다.

| 변수 | 값 |
|---|---|
| `GRAFANA_SSH_TARGET` | 중앙 서버의 SSH 접속 대상(`계정@호스트` 또는 SSH 설정의 별칭) |
| `GRAFANA_REMOTE_PORT` | 중앙 서버에 게시된 Grafana 포트 |
| `GRAFANA_LOCAL_PORT` | PC에서 사용할 빈 포트. 생략하면 `GRAFANA_REMOTE_PORT`와 같은 번호를 사용합니다. |

```sh
: "${GRAFANA_SSH_TARGET:?GRAFANA_SSH_TARGET is required}"
: "${GRAFANA_REMOTE_PORT:?GRAFANA_REMOTE_PORT is required}"
GRAFANA_LOCAL_PORT=${GRAFANA_LOCAL_PORT:-$GRAFANA_REMOTE_PORT}
printf 'http://localhost:%s\n' "$GRAFANA_LOCAL_PORT"
ssh -N -o ExitOnForwardFailure=yes \
  -L "127.0.0.1:${GRAFANA_LOCAL_PORT}:127.0.0.1:${GRAFANA_REMOTE_PORT}" "$GRAFANA_SSH_TARGET"
```

1. 터널을 열어 둔 채 출력된 주소를 브라우저에서 열고 **Grafana 조회 계정**으로 로그인합니다.
2. **Dashboards → Monitoring → 공용 로그 모니터링**에서 최근 15분을 선택하고 새로고침합니다.
3. **environment → project → service_name → host** 순서로 앱의 `LOG_ENVIRONMENT`, `LOG_PROJECT`, `LOG_SERVICE_NAME`, `LOG_HOST` 값을 선택합니다.
4. **본문 검색**에 전체 마커 또는 요청 ID를 대소문자까지 그대로 넣고 **실시간 로그**에서 원문을 확인합니다. 다른 서비스의 고유 ID로 바꾸면 결과가 없어야 합니다.

### Explore에서 LogQL로 조회하기

Explore 권한이 있으면 **앱 서버의 Alloy 디렉터리**에서 `jq`로 네 라벨과 검색어를 넣은 LogQL을 만듭니다.
`marker`에는 앞에서 출력한 문자열 또는 앱의 요청 ID를 지정하세요. 출력된 쿼리를 **Explore → Loki**에 붙여 넣습니다.

```sh
docker compose config --format json | jq -r --arg marker "${marker:?marker is required}" '
  .services.alloy.environment |
  "{environment=\(.LOG_ENVIRONMENT|@json), project=\(.LOG_PROJECT|@json), " +
  "service_name=\(.LOG_SERVICE_NAME|@json), host=\(.LOG_HOST|@json)} |= \($marker|@json)"
'
```

## 로그가 보이지 않을 때

앱 원본 로그와 `docker compose logs --tail=100 alloy`를 같은 시각에 대조하세요.

| 증상 | 확인할 항목 |
|---|---|
| 파일을 읽지 않음 | `LOG_DIR` 마운트, `LOG_FILE` 이름, 읽기 권한과 마지막 줄바꿈을 확인합니다. `LOG_TAIL_FROM_END=true`이면 수집 시작 후 새 줄을 씁니다. |
| Docker 수집 대상이 없음 | 소켓 경로와 접근 권한, `DOCKER_PROJECT`와 `DOCKER_SERVICE`가 실제 Compose 이름과 일치하는지 확인합니다. |
| 로그가 중복됨 | 같은 로그를 읽는 다른 입력이나 중복된 `forward_to`가 있는지, 읽기 위치 볼륨이 바뀌었는지 확인합니다. |
| `x509` 또는 연결 실패 | DNS, 포트, 방화벽, 인증서 이름과 체인, CA 파일 마운트를 확인합니다. |
| `401`과 `no org id` | 관리자에게 테넌트 ID를 누가 지정하는지 확인합니다. Alloy에서 지정해야 하면 [세 곳의 설정](#테넌트-id를-직접-지정할-때)을 확인합니다. |
| `401`, `403` — 인증 비활성화 | `LOKI_PUSH_URL`과 앱 서버의 접근 권한을 확인하고, 해당 주소가 인증 없이 전송을 허용하는지 관리자에게 확인합니다. |
| `401`, `403` — Basic 인증 | `PUSH_USER`, 비밀번호 파일의 경로와 권한, Compose의 두 `secrets` 설정과 `basic_auth`를 확인합니다. |
| `404`, `405` | `LOKI_PUSH_URL`의 경로와 `POST` 허용 여부를 확인합니다. |
| `400` | 네 라벨의 누락·빈 값, 추가 라벨, `loki.relabel` 경유 여부, 서버 시각을 확인합니다. |
| `413`, `429` | 프록시의 요청 크기 제한과 Loki 수집량 제한을 확인합니다. |
| `502` | 관리자에게 발생 시각과 응답 코드를 전달하고 전송 주소의 연결 상태를 확인해 달라고 요청합니다. |
| Grafana 접속 실패 | PC의 SSH 터널과 `GRAFANA_LOCAL_PORT`를 확인하고 중앙 서버의 게시 포트가 `GRAFANA_REMOTE_PORT`와 일치하는지 확인합니다. |
| `204` 이후 검색 결과가 없음 | 시간 범위를 넓히고 네 필터를 **All**로 바꾼 뒤 **본문 검색**을 비우고 새로고침합니다. |

### 중앙 서버에서 Basic 인증으로 외부 HTTPS 검증

**인증 비활성화 시 이 검사는 건너뛰세요.** Basic 인증을 사용하는 중앙 관리자는 [loki-monitoring 저장소의 외부 HTTPS 검증 절차](https://github.com/library-gdp/loki-monitoring/blob/main/README.md#외부-https-검증)에 따라
해당 저장소 루트에서 [검증 스크립트](https://github.com/library-gdp/loki-monitoring/blob/main/scripts/smoke-test.sh)를 실행할 수 있습니다.
중앙 서버의 셸에서 `LOKI_PUSH_URL`과 `PUSH_USER`는 앱 서버와 같은 값으로 설정합니다.
`PUSH_PASSWORD_FILE`은 **중앙 서버에 있는** 비밀번호 파일 경로입니다. 이 경로가 빠지면 스크립트가 외부 전송 검사를 건너뜁니다.

```sh
LOKI_PUSH_URL="${LOKI_PUSH_URL:?LOKI_PUSH_URL is required}" \
PUSH_USER="${PUSH_USER:?PUSH_USER is required}" \
PUSH_PASSWORD_FILE="${PUSH_PASSWORD_FILE:?PUSH_PASSWORD_FILE is required}" \
  ./scripts/smoke-test.sh
```
