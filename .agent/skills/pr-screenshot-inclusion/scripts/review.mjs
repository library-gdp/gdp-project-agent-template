import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const marker = "<!-- pr-ui-review:v1 -->\n";
const archive = /^<!-- pr-ui-review:superseded-by:(\d+) -->\n/;
const detailsEnd = "\n\n</details>";
const configPath = ".agent/pr-ui-review.json";

function run(command, args, input) {
  const result = spawnSync(command, args, { input, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || `${command} 종료 코드 ${result.status}`);
  return result.stdout;
}

function commit(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha ?? "")) throw new Error("전체 커밋 SHA가 필요합니다.");
  run("git", ["cat-file", "-e", `${sha}^{commit}`]);
  return sha;
}

function scope(base, head, before) {
  commit(base);
  commit(head);
  if (before !== undefined) commit(before);
  const config = JSON.parse(run("git", ["show", `${head}:${configPath}`]));
  if (config.enabled === false) return { status: "disabled", base, head };
  if (config.enabled !== true || !Array.isArray(config.paths) || config.paths.length === 0 ||
      !config.paths.every(path => typeof path === "string" && path.trim().length > 0)) {
    throw new Error(`${configPath}의 enabled와 paths를 확인하세요.`);
  }
  const mergeBase = run("git", ["merge-base", base, head]).trim();
  const triggerBase = before ?? mergeBase;
  // Disable rename detection so a move across the configured boundary checks both paths.
  const changed = run("git", [
    "diff", "--no-renames", "--name-only", "-z", triggerBase, head, "--", ...config.paths,
  ]).split("\0").filter(Boolean);
  return { status: changed.length ? "required" : "skipped", base, head, mergeBase, triggerBase, changed };
}

function api(path, args = [], payload) {
  const input = payload === undefined ? [] : ["--input", "-"];
  return JSON.parse(run("gh", ["api", path, ...args, ...input], JSON.stringify(payload)));
}

function reviewContext(repo, pr) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "") || !/^[1-9]\d*$/.test(pr ?? "")) {
    throw new Error("OWNER/REPO와 PR 번호가 필요합니다.");
  }
  const pull = `repos/${repo}/pulls/${pr}`;
  const endpoint = `${pull}/reviews`;
  const login = api("user").login;
  if (!login) throw new Error("GitHub 리뷰 작성 계정을 확인할 수 없습니다.");
  const owned = review => review.user?.login === login && review.state === "COMMENTED" &&
    review.body?.startsWith(marker);
  const list = () => api(endpoint, ["--paginate", "--slurp"]).flat().filter(owned);
  return { pull, endpoint, owned, list };
}

function assertCurrent(pull, base, head) {
  if (!/^[0-9a-f]{40}$/.test(base ?? "") || !/^[0-9a-f]{40}$/.test(head ?? "")) {
    throw new Error("검증에 사용한 전체 base 및 HEAD SHA가 필요합니다.");
  }
  const pr = api(pull);
  if (pr.state !== "open" || pr.base.sha !== base || pr.head.sha !== head) {
    throw new Error("열린 PR의 base 또는 HEAD가 검증 시점과 다릅니다.");
  }
}

function originalBody(review) {
  const body = review.body.slice(marker.length).trimEnd();
  if (!archive.test(body)) return body;
  const contentStart = body.indexOf("</summary>\n\n");
  if (contentStart === -1 || !body.endsWith(detailsEnd)) {
    throw new Error(`이전 리뷰 ${review.id}의 접힌 본문을 읽을 수 없습니다.`);
  }
  return body.slice(contentStart + "</summary>\n\n".length, -detailsEnd.length);
}

function publish(repo, pr, base, head, file) {
  if (!file) throw new Error("리뷰 Markdown 파일이 필요합니다.");
  const body = readFileSync(file, "utf8").trim();
  if (!body || body.startsWith(marker.trimEnd()) || archive.test(`${body}\n`)) {
    throw new Error("리뷰 본문을 확인하세요. 자동화 표식은 도구가 추가합니다.");
  }
  const { pull, endpoint, owned, list } = reviewContext(repo, pr);
  assertCurrent(pull, base, head);
  const existing = list().find(review => review.commit_id === head &&
    review.body.trimEnd() === marker + body);
  const id = existing?.id ?? api(endpoint, ["--method", "POST"], {
    event: "COMMENT", commit_id: head, body: marker + body,
  }).id;
  const posted = api(`${endpoint}/${id}`);
  if (!owned(posted) || posted.commit_id !== head || posted.body.trimEnd() !== marker + body ||
      !posted.html_url) {
    throw new Error("GitHub에 게시된 Comment Review를 확인할 수 없습니다.");
  }
  assertCurrent(pull, base, head);
  return { id: posted.id, url: posted.html_url };
}

function supersede(repo, pr, base, head, id) {
  if (!/^[1-9]\d*$/.test(id ?? "")) throw new Error("최신 리뷰 ID가 필요합니다.");
  const { pull, endpoint, owned, list } = reviewContext(repo, pr);
  assertCurrent(pull, base, head);
  const latest = api(`${endpoint}/${id}`);
  const reviews = list();
  if (!owned(latest) || latest.commit_id !== head || !latest.html_url ||
      archive.test(latest.body.slice(marker.length)) || reviews.some(review => review.id > latest.id)) {
    throw new Error("현재 HEAD에 게시된 최신 자동화 리뷰를 확인할 수 없습니다.");
  }
  const updated = [];
  for (const review of reviews.filter(review => review.id < latest.id)) {
    const body = marker + `<!-- pr-ui-review:superseded-by:${latest.id} -->\n` +
      `[최신 브라우저 검증 리뷰](${latest.html_url})\n\n` +
      "<details>\n<summary>이전 브라우저 검증 결과</summary>\n\n" +
      originalBody(review) + detailsEnd;
    if (body === review.body.trimEnd()) continue;
    assertCurrent(pull, base, head);
    api(`${endpoint}/${review.id}`, ["--method", "PUT"], { body });
    updated.push(review.id);
  }
  return { updated };
}

const [action, ...args] = process.argv.slice(2);
try {
  let result;
  switch (action) {
    case "scope":
      result = scope(...args);
      break;
    case "history":
      result = reviewContext(...args).list().map(review => ({
        id: review.id, commit: review.commit_id, url: review.html_url, body: originalBody(review),
      }));
      break;
    case "publish":
      result = publish(...args);
      break;
    case "supersede":
      result = supersede(...args);
      break;
    default:
      throw new Error(
        "scope BASE HEAD [BEFORE_PUSH]\n" +
        "history OWNER/REPO PR\n" +
        "publish OWNER/REPO PR BASE HEAD BODY_FILE\n" +
        "supersede OWNER/REPO PR BASE HEAD REVIEW_ID",
      );
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
