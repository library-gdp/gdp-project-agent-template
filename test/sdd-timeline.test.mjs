import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../.agent/skills/sdd-workflow/scripts/timeline.mjs", import.meta.url));

function fixture(t) {
	const cwd = mkdtempSync(join(tmpdir(), "sdd-timeline-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	function run(args, input = "", session = "") {
		return spawnSync(process.execPath, [script, ...args], {
			cwd, input, encoding: "utf8",
			env: { ...process.env, CLAUDE_CONFIG_DIR: cwd, CLAUDE_CODE_SESSION_ID: session },
		});
	}
	return { cwd, run };
}

test("단계 기록을 파일 없이 전달하고 다른 반복의 결과를 함께 집계한다", (t) => {
	const { cwd, run } = fixture(t);
	const records = ["1", "2"].map((n) => {
		const start = run(["start"]).stdout.trim();
		const result = run(["end", "test", n, start]);
		assert.equal(result.status, 0, result.stderr);
		assert.equal(JSON.parse(result.stdout).usage, null);
		return result.stdout;
	});
	const summary = run(["summary"], records.reverse().join(""));
	assert.equal(summary.status, 0, summary.stderr);
	assert.match(summary.stdout, /\| test \| 1 \|.*—[^\n]*\n\| test \| 2 \|/);
	assert.deepEqual(readdirSync(cwd), []);
});

test("해당 구간의 메시지만 중복 없이 집계하고 세션 ID와 원문은 전송하지 않는다", (t) => {
	const { cwd, run } = fixture(t);
	const project = join(cwd, "projects", "example");
	const session = "private-session";
	const sub = join(project, session, "subagents");
	mkdirSync(sub, { recursive: true });
	const start = "2020-01-01T00:00:00.000Z";
	function message(id, tokens, timestamp = start) {
		return JSON.stringify({
			type: "assistant", timestamp,
			message: { id, model: "model-a", content: "private-text", usage: { input_tokens: tokens, output_tokens: 1 } },
		});
	}
	writeFileSync(join(project, session + ".jsonl"), [
		message("old", 100, "2019-12-31T23:59:59.000Z"), message("main", 2), message("main", 5),
	].join("\n"));
	writeFileSync(join(sub, "agent.jsonl"), message("child", 3));
	const result = run(["end", "review", "1", start], "", session);
	assert.equal(result.status, 0, result.stderr);
	assert.doesNotMatch(result.stdout, /private-session|private-text/);
	const summary = run(["summary"], result.stdout);
	assert.equal(summary.status, 0, summary.stderr);
	assert.match(summary.stdout, /\| model-a \| 8 \| 0 \| 0 \| 2 \| 10 \|/);
});

test("중복되거나 잘못된 원격 기록은 집계하지 않는다", (t) => {
	const { run } = fixture(t);
	const record = run(["end", "plan", "-", "2020-01-01T00:00:00.000Z"]).stdout;
	assert.equal(run(["summary"], record + record).status, 1);
	assert.equal(run(["summary"], record.replace('"plan"', '"test"')).status, 1);
	assert.equal(run(["summary"], "invalid JSON").status, 1);
	assert.equal(run(["end", "review", "4", "2020-01-01T00:00:00.000Z"]).status, 1);
});
