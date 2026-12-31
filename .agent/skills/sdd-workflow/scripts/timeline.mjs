#!/usr/bin/env node
// start → 시작 시각, end → 문서에 첨부할 수행 기록 한 줄, summary → 표준 입력의 JSON Lines를 집계한다.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const SINGLE = ["explore", "plan", "architecture", "report"];
const REPEATED = ["implementation", "test", "review", "verification_gate"];
const FIELDS = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"];
const MODEL_NAME = /^[\w./:-]+$/;
const [command, ...args] = process.argv.slice(2);

if (command === "start" && args.length === 0) {
	console.log(new Date().toISOString());
} else if (command === "end" && args.length === 3) {
	const [stage, iteration, start] = args;
	const end = new Date().toISOString();
	checkInterval({ stage, iteration, start, end });
	console.log(JSON.stringify({ stage, iteration, start, end, usage: measure(start, end) }));
} else if (command === "summary" && args.length === 0) {
	summary(readRecords(readFileSync(0, "utf8")));
} else {
	fail("usage: timeline.mjs start | end <stage> <1|2|3|-> <start-iso> | summary");
}

function checkInterval({ stage, iteration, start, end }) {
	const valid = SINGLE.includes(stage)
		? iteration === "-"
		: REPEATED.includes(stage) && ["1", "2", "3"].includes(iteration);
	if (!valid) fail("단계와 iteration을 확인하세요.");
	for (const value of [start, end]) {
		if (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
			fail("시각은 start 명령이 출력한 ISO 형식이어야 합니다.");
		}
	}
	if (Date.parse(start) > Date.parse(end)) fail("종료 시각이 시작 시각보다 빠릅니다.");
}

// 외부 문서에서 세션 ID나 파일 경로를 받지 않는다. 현재 세션의 모델별 합계만 저장한다.
function measure(start, end) {
	const session = process.env.CLAUDE_CODE_SESSION_ID;
	if (!session || !/^[\w-]+$/.test(session)) return null;
	const byModel = new Map();
	const from = Date.parse(start);
	const until = Date.parse(end);
	for (const msg of loadAssistantMessages(session)) {
		if (msg.t >= from && msg.t < until) {
			const model = MODEL_NAME.test(msg.model) ? msg.model : "unknown";
			addUsage(getOrInit(byModel, model), msg.usage);
		}
	}
	return byModel.size ? Object.fromEntries(byModel) : null;
}

function readRecords(input) {
	const records = [];
	const seen = new Set();
	for (const line of input.split("\n")) {
		if (!line.trim()) continue;
		let record;
		try {
			record = JSON.parse(line);
		} catch {
			fail("수행 기록은 한 줄에 JSON 객체 하나씩 입력하세요.");
		}
		if (!record || typeof record !== "object") fail("수행 기록이 올바르지 않습니다.");
		checkInterval(record);
		if (record.usage !== null) {
			if (!record.usage || typeof record.usage !== "object" || Array.isArray(record.usage)) {
				fail("토큰 사용량이 올바르지 않습니다.");
			}
			for (const [model, counts] of Object.entries(record.usage)) {
				if (!MODEL_NAME.test(model)) fail("모델 이름을 확인하세요.");
				if (!FIELDS.every((field) => Number.isSafeInteger(counts?.[field]) && counts[field] >= 0)) {
					fail("모델별 토큰 수를 확인하세요.");
				}
			}
		}
		const key = `${record.stage}#${record.iteration}`;
		if (seen.has(key)) fail(`중복된 수행 기록: ${key}`);
		seen.add(key);
		records.push(record);
	}
	if (!records.length) fail("수행 기록이 비어 있습니다.");
	return records.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

function summary(records) {
	const begin = Date.parse(records[0].start);
	const end = Math.max(...records.map((r) => Date.parse(r.end)));
	const byModel = new Map();
	const total = {};
	const out = [
		`- 시작: ${fmtTime(begin)}`,
		`- 종료: ${fmtTime(end)}`,
		`- 총 경과 시간: ${fmtDuration(end - begin)}`,
		"",
		"### 단계별 수행 시간 및 토큰 사용량",
		"",
		"| 단계 | Iteration | 시작 | 종료 | 소요 시간 | Input | Cache 생성 | Cache 읽기 | Output | 합계 |",
		"|---|---|---|---|---|---:|---:|---:|---:|---:|",
	];
	for (const r of records) {
		const usage = {};
		for (const [model, counts] of Object.entries(r.usage ?? {})) {
			addUsage(usage, counts);
			addUsage(getOrInit(byModel, model), counts);
			addUsage(total, counts);
		}
		const elapsed = fmtDuration(Date.parse(r.end) - Date.parse(r.start));
		out.push(`| ${r.stage} | ${r.iteration} | ${fmtTime(r.start)} | ${fmtTime(r.end)} | ${elapsed} | ${usageCells(usage)} |`);
	}
	out.push(`| **합계** | | | | ${fmtDuration(end - begin)} | ${usageCells(total)} |`);
	if (byModel.size) {
		out.push(
			"", "### 모델별 토큰 사용량", "",
			"| 모델 | Input | Cache 생성 | Cache 읽기 | Output | 합계 |",
			"|---|---:|---:|---:|---:|---:|",
		);
		for (const [model, usage] of byModel) out.push(`| ${model} | ${usageCells(usage)} |`);
	}
	out.push("", "> 토큰은 측정된 Claude Code 단계와 해당 서브에이전트의 합계다. —는 미측정을 뜻한다.");
	console.log(out.join("\n"));
}

function loadAssistantMessages(sid) {
	const root = join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects");
	if (!existsSync(root)) return [];
	const files = [];
	for (const project of readdirSync(root)) {
		const main = join(root, project, `${sid}.jsonl`);
		if (existsSync(main)) files.push(main);
		const subDir = join(root, project, sid, "subagents");
		if (existsSync(subDir)) {
			for (const f of readdirSync(subDir)) if (f.endsWith(".jsonl")) files.push(join(subDir, f));
		}
	}
	// 스트리밍 중 같은 메시지가 여러 레코드로 기록되므로 message id로 중복을 제거한다.
	const byId = new Map();
	for (const f of files) {
		for (const line of readFileSync(f, "utf8").split("\n")) {
			if (!line) continue;
			let r;
			try {
				r = JSON.parse(line);
			} catch {
				continue;
			}
			if (r.type !== "assistant" || !r.message?.usage) continue;
			const id = r.message.id ?? r.uuid;
			byId.set(id, { t: Date.parse(r.timestamp), model: r.message.model ?? "unknown", usage: r.message.usage });
		}
	}
	return [...byId.values()];
}

function addUsage(acc, usage) {
	for (const field of FIELDS) acc[field] = (acc[field] ?? 0) + (usage[field] ?? 0);
}

function getOrInit(map, key) {
	if (!map.has(key)) map.set(key, {});
	return map.get(key);
}

function usageCells(usage) {
	if (!Object.keys(usage).length) return "— | — | — | — | —";
	const counts = FIELDS.map((field) => usage[field]);
	return [...counts, counts.reduce((a, b) => a + b)].map((n) => n.toLocaleString("en-US")).join(" | ");
}

function fmtTime(t) {
	const d = new Date(t);
	const p = (x) => String(x).padStart(2, "0");
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function fmtDuration(ms) {
	const s = Math.max(0, Math.round(ms / 1000));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m ${String(sec).padStart(2, "0")}s` : `${m}m ${String(sec).padStart(2, "0")}s`;
}

function fail(message) {
	console.error(message);
	process.exit(1);
}
