#!/usr/bin/env node

const fs = require("fs");

const payload = JSON.parse(fs.readFileSync(0, "utf8"));
const input = payload.case ? payload.case.input : payload.input;
const skillName = payload.skill && payload.skill.name ? payload.skill.name : "unknown-skill";

const response = [
  `我会使用 ${skillName} 来处理这个输入：${input}`,
  "",
  "在执行前，我需要先确认：",
  "",
  "1. 第一版成功标准是什么？",
  "2. 目标用户是谁？",
  "3. 哪些事情明确不做？",
  "4. 评分维度有哪些？",
  "5. 是否需要保存运行结果？",
  "",
  "建议先做最小可用版本：读取 skill、执行一次任务、保存 response 和 trace，然后输出评分报告。",
].join("\n");

console.log(JSON.stringify({
  response,
  trace: {
    skill_used: true,
    skill_read: true,
    tool_calls: [
      { name: "read_skill", target: payload.skill && payload.skill.path },
      { name: "generate_response" }
    ],
    files_changed: []
  },
  notes: ["mock runner 用于本地验证自动执行流程。"]
}, null, 2));
