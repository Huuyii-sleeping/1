#!/usr/bin/env node

const fs = require("fs");
const os = require("os");
const path = require("path");
const childProcess = require("child_process");

const payload = JSON.parse(fs.readFileSync(0, "utf8"));
const skill = payload.skill || {};
const input = payload.case ? payload.case.input : payload.input;
const expected = payload.case ? payload.case.expected : {};

if (!skill.content || !input) {
  console.error("codex-runner 需要 payload.skill.content 和 input。");
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-score-codex-"));
const outputFile = path.join(tmpDir, "last-message.md");
const cwd = process.env.CODEX_RUNNER_CWD || process.cwd();
const sandbox = process.env.CODEX_RUNNER_SANDBOX || "read-only";
const model = process.env.CODEX_RUNNER_MODEL;

const prompt = [
  "你正在作为 Skill Score 的 runner 执行一个真实 skill。",
  "",
  "请严格按照下面的 SKILL.md 内容执行任务。",
  "只输出最终 response，不要输出评分 JSON，不要解释 runner 机制。",
  "",
  "## SKILL.md",
  "",
  skill.content,
  "",
  "## 用户输入",
  "",
  input,
  "",
  "## 评测期望",
  "",
  JSON.stringify(expected, null, 2),
  "",
].join("\n");

const args = [
  "exec",
  "--skip-git-repo-check",
  "--ephemeral",
  "--color",
  "never",
  "-s",
  sandbox,
  "-C",
  cwd,
  "-o",
  outputFile,
];

if (model) {
  args.push("-m", model);
}

args.push("-");

const startedAt = Date.now();
const result = childProcess.spawnSync("codex", args, {
  input: prompt,
  encoding: "utf8",
  maxBuffer: 1024 * 1024 * 20,
});
const durationMs = Date.now() - startedAt;

if (result.error) {
  console.error(`codex-runner 启动失败：${result.error.message}`);
  process.exit(1);
}

if (result.status !== 0) {
  console.error(result.stderr || result.stdout || `codex exec 失败，退出码 ${result.status}`);
  process.exit(result.status || 1);
}

const response = fs.existsSync(outputFile)
  ? fs.readFileSync(outputFile, "utf8")
  : result.stdout;

console.log(JSON.stringify({
  response,
  trace: {
    skill_used: true,
    skill_read: true,
    tool_calls: [
      { name: "codex_exec", target: skill.path || null }
    ],
    files_changed: [],
    duration_ms: durationMs,
    runner: "codex-runner",
    cwd,
    sandbox,
    model: model || null
  },
  notes: [
    "codex-runner 已调用真实 codex exec 执行 skill。"
  ]
}, null, 2));
