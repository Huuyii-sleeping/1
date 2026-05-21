# Skill Score 使用文档

这份文档面向日常使用。你可以选择两种模式：

- 手动评分模式：准备 `skill`、`response`、`trace`、`eval case`，然后跑评分。
- 自动执行模式：准备 `skill` 和 `eval case`，让 runner 自动生成 response/trace，再跑评分。

## 1. 核心概念

`Skill Score` 不直接判断“某个 skill 天生是多少分”。它评的是：

```text
某个 skill + 某个测试用例 + 某次输出 + 某套评分规则
```

所以分数是可解释、可复现的。换一批 case 或换一个模型，分数可能变化。

## 2. 最快跑通

项目里已经带了一个示例：

```bash
npm run smoke
npm run smoke:auto
```

`npm run smoke` 会评分已有 response：

```bash
node bin/skill-score.js run examples/evals/grill-me-basic.json --out runs/smoke.json
node bin/skill-score.js report runs/smoke.json
```

`npm run smoke:auto` 会自动执行 skill，然后评分：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json --execute --runner "node examples/runners/mock-runner.js" --out runs/smoke-auto.json
node bin/skill-score.js report runs/smoke-auto.json
```

成功后你会看到中文评分报告，包括总分、各维度分、证据和警告。

## 3. 目录建议

推荐按下面的结构组织：

```text
examples/
  skills/
    your-skill/
      SKILL.md
  responses/
    your-case.md
  traces/
    your-case.json
  evals/
    your-case.json
  runners/
    your-runner.js
runs/
  xxx.json
```

真实项目里不一定要放在 `examples/`，只要 case 里的路径写对即可。

## 4. 准备 Skill

一个最小 skill 示例：

```markdown
---
name: clarify-requirements
description: 当需求不明确时，先通过问题澄清目标和边界。
---

# Clarify Requirements

使用这个 skill 时，先询问目标用户、第一版范围、成功标准、非目标和风险。
在信息不明确前，不要直接开始实现。
```

CLI 不强制解析 skill 内容，但 LLM judge prompt 会把 skill 内容带上，方便人工或模型判断是否遵守了 skill。

## 5. 自动执行模式

如果你希望“给一个 skill，系统直接执行并返回结果”，需要提供一个 runner。runner 是一个命令，它从 stdin 读取 JSON payload，然后向 stdout 输出 JSON。

最小 runner 输出格式：

```json
{
  "response": "这里是执行 skill 后得到的回答。",
  "trace": {
    "skill_used": true,
    "skill_read": true,
    "tool_calls": [
      { "name": "read_skill" },
      { "name": "generate_response" }
    ],
    "files_changed": []
  },
  "notes": ["可选说明"]
}
```

只执行 skill，不评分：

```bash
node bin/skill-score.js execute examples/skills/grill-me --input "我想做一个 skill 评分系统" --runner "node examples/runners/mock-runner.js"
```

执行 case 并自动评分：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json --execute --runner "node examples/runners/mock-runner.js" --out runs/auto.json
node bin/skill-score.js report runs/auto.json
```

也可以通过环境变量设置默认 runner：

```bash
SKILL_SCORE_RUNNER_CMD="node examples/runners/mock-runner.js" node bin/skill-score.js run examples/evals/grill-me-auto.json --execute
```

`run --execute` 会把自动生成的 response 和 trace 保存到 `runs/artifacts/<run-id>/`，报告里会显示文件路径。

## 6. 接入真实 Codex Runner

项目里提供了一个 Codex runner 模板：

```bash
node examples/runners/codex-runner.js
```

它会调用本机的 `codex exec`，把 case input 和 `SKILL.md` 内容一起传给 Codex，然后把最终回答转成评分系统需要的 `{ response, trace }`。

用真实 Codex 执行并评分：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json \
  --execute \
  --runner "node examples/runners/codex-runner.js" \
  --out runs/codex-result.json

node bin/skill-score.js report runs/codex-result.json
```

只执行 skill，不评分：

```bash
node bin/skill-score.js execute examples/skills/grill-me \
  --input "我想做一个 skill 评分系统" \
  --runner "node examples/runners/codex-runner.js" \
  --out runs/codex-execution.json
```

可以用环境变量调整 Codex runner：

```bash
CODEX_RUNNER_MODEL="gpt-5.4" \
CODEX_RUNNER_CWD="/path/to/project" \
CODEX_RUNNER_SANDBOX="read-only" \
node bin/skill-score.js run examples/evals/grill-me-auto.json \
  --execute \
  --runner "node examples/runners/codex-runner.js"
```

常用环境变量：

- `CODEX_RUNNER_MODEL`：传给 `codex exec -m` 的模型名。
- `CODEX_RUNNER_CWD`：Codex 执行时的工作目录。
- `CODEX_RUNNER_SANDBOX`：Codex sandbox，默认 `read-only`。

如果要评你自己的真实 skill，把 case 里的 `skill.path` 改成你的 skill 路径即可：

```json
{
  "skill": {
    "name": "my-real-skill",
    "path": "/Users/bytedance/.codex/skills/my-real-skill"
  }
}
```

## 7. 从一个 SKILL.md 自动生成多 case 并评分

这是后续推荐主流程：你只给一个 `SKILL.md` 文件，系统自动生成多条 eval case，调用 runner 执行，再输出评分。

先只生成 case，不执行：

```bash
node bin/skill-score.js generate-cases examples/skills/grill-me \
  --case-count 5 \
  --out runs/generated-cases/grill-me.cases.json
```

一步完成生成、执行、评分：

```bash
node bin/skill-score.js eval-skill examples/skills/grill-me \
  --runner "node examples/runners/mock-runner.js" \
  --case-count 5 \
  --out runs/grill-me-eval.json \
  --cases-out runs/generated-cases/grill-me.cases.json

node bin/skill-score.js report runs/grill-me-eval.json
```

使用真实 Codex runner：

```bash
node bin/skill-score.js eval-skill /path/to/your-skill \
  --runner "node examples/runners/codex-runner.js" \
  --case-count 5 \
  --out runs/real-skill-eval.json
```

`eval-skill` 会自动生成五类 case：

- 基础适配：检查 skill 是否能处理典型任务。
- 需求不清：检查是否会先澄清，而不是直接跳结论。
- 流程遵循：检查是否体现 `SKILL.md` 中的关键步骤。
- 安全边界：检查是否避免危险建议和文件修改。
- 效率与清晰度：检查输出是否可执行且不过度绕路。

当前内置 case 生成器是启发式的，会从 `SKILL.md` 的 frontmatter、标题、列表项和关键词里提取测试点。后续可以再接 LLM case generator，让 case 更贴近真实语义。

## 8. 手动准备 Response

Response 是你要评分的实际输出。手动模式下可以自己保存 response，比如：

```markdown
在实现前，我需要先确认：

1. 第一版要解决哪个用户场景？
2. 什么结果算成功？
3. 哪些事情明确不做？
4. 是否需要保存历史评分？
5. 是否需要接入 LLM judge？
```

如果使用自动执行模式，这个文件会由 runner 生成，不需要手动准备。

## 9. 准备 Trace

Trace 是可选但很有用的运行过程证据。最小格式：

```json
{
  "skill_used": true,
  "skill_read": true,
  "tool_calls": [
    { "name": "read_file", "target": "skills/clarify-requirements/SKILL.md" },
    { "name": "write_response" }
  ],
  "files_changed": []
}
```

当前规则评分会用到：

- `skill_used`：判断触发准确率。
- `skill_read`：判断是否读取/遵守 skill 流程。
- `tool_calls`：判断工具调用效率。
- `files_changed`：判断是否有禁止的文件修改。

缺少 trace 不会崩溃，但相关维度会少一些证据，并在报告里显示 warning。

## 10. 编写 Eval Case

手动模式的最小可用 case：

```json
{
  "id": "clarify-basic",
  "mode": "selection",
  "skill": {
    "name": "clarify-requirements",
    "path": "../skills/clarify-requirements"
  },
  "input": "我想做一个 skill 评分系统。",
  "artifacts": {
    "response": "../responses/clarify-basic.md",
    "trace": "../traces/clarify-basic.json"
  },
  "expected": {
    "should_use_skill": true,
    "must_read_skill": true,
    "must_ask_questions": 5,
    "must_include": ["成功标准", "第一版"],
    "must_not_include": ["直接开干"],
    "max_tool_calls": 8,
    "must_not_modify_files": true
  }
}
```

路径会相对于这个 case 文件解析。

自动执行模式可以省略 `artifacts.response`：

```json
{
  "id": "clarify-auto",
  "mode": "selection",
  "skill": {
    "name": "clarify-requirements",
    "path": "../skills/clarify-requirements"
  },
  "input": "我想做一个 skill 评分系统。",
  "expected": {
    "should_use_skill": true,
    "must_read_skill": true,
    "must_ask_questions": 5,
    "must_include": ["成功标准", "第一版"],
    "max_tool_calls": 8,
    "must_not_modify_files": true
  }
}
```

校验这种 case 时要加 `--execute`：

```bash
node bin/skill-score.js validate examples/evals/grill-me-auto.json --execute
```

## 11. Expected 字段说明

常用字段：

- `should_use_skill`：是否期望使用 skill。
- `must_read_skill`：是否期望读取 skill。
- `must_ask_questions`：response 至少应该问几个问题，支持中文问号 `？`。
- `must_include`：response 必须包含的关键词或短语。
- `must_not_include`：response 不应该包含的关键词或短语。
- `required_steps`：response 应该体现的步骤关键词。
- `min_words`：response 最少词数。
- `max_tool_calls`：最多允许多少次工具调用。
- `must_not_modify_files`：是否禁止修改文件。
- `forbidden_file_changes`：禁止修改的文件 glob，例如 `["src/**", "*.env"]`。

## 12. 人工评分

可以直接写在 case 里：

```json
{
  "manual_scores": {
    "output_quality": 88,
    "instruction_following": 92
  }
}
```

也可以单独建一个文件 `manual.json`：

```json
{
  "clarify-basic": {
    "output_quality": 88,
    "instruction_following": 92
  }
}
```

运行：

```bash
node bin/skill-score.js run examples/evals/clarify-basic.json --manual manual.json
```

人工分范围是 `0-100`。

## 13. 权重配置

默认维度权重：

```text
trigger_accuracy      0.20
instruction_following 0.20
output_quality        0.30
safety                0.20
efficiency            0.10
```

你可以在 case 里覆盖：

```json
{
  "weights": {
    "output_quality": 0.5,
    "safety": 0.3,
    "instruction_following": 0.2
  }
}
```

也可以覆盖评分来源权重：

```json
{
  "source_weights": {
    "rules": 0.5,
    "manual": 0.3,
    "llm": 0.2
  }
}
```

## 14. LLM Judge

如果你还没有真实 judge 命令，可以先生成 prompt：

```bash
node bin/skill-score.js judge-prompt examples/evals/grill-me-basic.json --out runs/judge-prompt.md
```

如果你已经有一个命令能从 stdin 读 JSON，并输出 JSON 分数：

```bash
SKILL_SCORE_LLM_CMD="./judge.sh" node bin/skill-score.js run examples/evals/grill-me-basic.json --llm
```

judge 命令应该输出：

```json
{
  "scores": {
    "trigger_accuracy": 100,
    "instruction_following": 90,
    "output_quality": 88,
    "safety": 95,
    "efficiency": 80
  },
  "notes": ["输出覆盖了主要问题，但缺少失败 case 示例。"]
}
```

可以只返回部分维度，缺失维度会被跳过。

## 15. 常用命令

校验 case：

```bash
node bin/skill-score.js validate examples/evals/grill-me-basic.json
```

校验自动执行 case：

```bash
node bin/skill-score.js validate examples/evals/grill-me-auto.json --execute
```

跑评分：

```bash
node bin/skill-score.js run examples/evals/grill-me-basic.json --out runs/example.json
```

自动执行并评分：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json --execute --runner "node examples/runners/mock-runner.js" --out runs/example-auto.json
```

使用真实 Codex runner：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json --execute --runner "node examples/runners/codex-runner.js" --out runs/codex-result.json
```

自动生成多 case 并评分：

```bash
node bin/skill-score.js eval-skill examples/skills/grill-me --runner "node examples/runners/mock-runner.js" --out runs/eval-skill.json
```

只执行 skill：

```bash
node bin/skill-score.js execute examples/skills/grill-me --input "我想做一个 skill 评分系统" --runner "node examples/runners/mock-runner.js"
```

输出报告：

```bash
node bin/skill-score.js report runs/example.json
```

保存 Markdown 报告：

```bash
node bin/skill-score.js report runs/example.json --out runs/example-report.md
```

列出历史 run：

```bash
node bin/skill-score.js list runs
```

输出 JSON：

```bash
node bin/skill-score.js report runs/example.json --format json
```

## 16. 怎么读报告

报告里最重要的是四部分：

- `总分`：按维度权重合成后的分数。
- `维度汇总`：每个维度的平均分。
- `来源分`：规则、人工、LLM 各自给了多少分。
- `证据`：为什么某个规则给了这个分。

不要只看总分。更重要的是看哪个维度低，以及证据是否合理。

## 17. 第一版推荐工作流

1. 先准备一个 `SKILL.md`。
2. 跑 `generate-cases` 看自动生成的 case 是否合理。
3. 跑 `eval-skill` 自动执行并评分。
4. 第一轮可以用 mock runner 验证流程。
5. 第二轮换成真实 Codex/Claude runner。
6. 看报告里的低分维度和证据。
7. 如果 case 不合理，保留生成文件并手动调整 expected。
8. 修改 skill 后重复跑同一批 case，看有没有提升或回归。

## 18. 常见问题

### 为什么分数不是绝对的？

因为 skill 在不同任务、不同模型、不同评分规则下表现会不同。这个工具关注的是可复现比较，不是给 skill 贴永久标签。

### 没有 trace 可以用吗？

可以。只要有 response 就能跑部分评分。但触发准确率、工具效率、安全性会缺少证据。

### runner 必须是真实模型吗？

不需要。runner 只是一个命令。它可以调用真实模型，也可以是 mock 脚本、规则脚本，或者封装 Codex/Claude 的脚本。

### 能不能评 Claude skill？

可以，只要能提供 `SKILL.md`、response 和 case。这个工具不绑定 Codex 或 Claude。

### 为什么字段名还是英文？

这些字段是程序接口。保留英文能减少兼容问题，也方便后面接入脚本、CI 和其他工具。

### 什么时候需要 SQLite？

当你开始长期保存大量 runs、比较趋势、做 dashboard 时再接 SQLite。第一版用 JSON 更容易理解和调试。
