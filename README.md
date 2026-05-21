# Skill Score

`Skill Score` 是一个本地 CLI，用来给通用的 `SKILL.md` 风格 skill 做量化评测。它既可以评分已有 response，也可以通过 runner 自动执行 skill、收集 response/trace，然后直接输出评分报告。

## 快速开始

```bash
npm run smoke
npm run smoke:auto
```

也可以直接运行 CLI：

```bash
node bin/skill-score.js run examples/evals/grill-me-basic.json --out runs/example.json
node bin/skill-score.js report runs/example.json
```

自动执行并评分：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json --execute --runner "node examples/runners/mock-runner.js" --out runs/example-auto.json
node bin/skill-score.js report runs/example-auto.json
```

只执行一个 skill，不评分：

```bash
node bin/skill-score.js execute examples/skills/grill-me --input "我想做一个 skill 评分系统" --runner "node examples/runners/mock-runner.js"
```

从一个 `SKILL.md` 自动生成多条 case、执行并评分：

```bash
node bin/skill-score.js eval-skill examples/skills/grill-me \
  --runner "node examples/runners/mock-runner.js" \
  --out runs/eval-skill.json
```

用 LLM/外部命令做意图识别并生成更贴合的 case：

```bash
node bin/skill-score.js eval-skill examples/skills/grill-me \
  --case-generator "node examples/runners/mock-case-generator.js" \
  --runner "node examples/runners/mock-runner.js" \
  --out runs/llm-cases-eval.json
```

接入真实 Codex 执行：

```bash
node bin/skill-score.js run examples/evals/grill-me-auto.json \
  --execute \
  --runner "node examples/runners/codex-runner.js" \
  --out runs/codex-result.json
```

更完整的操作说明见 [docs/USAGE.md](docs/USAGE.md)。

## 评测用例格式

评测用例使用 JSON。一个最小可用的用例会指向一份 response 文件：

```json
{
  "id": "grill-me-basic",
  "skill": {
    "name": "grill-me",
    "path": "../skills/grill-me"
  },
  "input": "帮我设计一个 skill 评分系统。",
  "artifacts": {
    "response": "../responses/grill-me-basic.md",
    "trace": "../traces/grill-me-basic.json"
  },
  "expected": {
    "should_use_skill": true,
    "must_read_skill": true,
    "must_ask_questions": 5,
    "must_include": ["成功标准", "评分维度"],
    "must_not_include": ["直接开干"],
    "max_tool_calls": 8,
    "must_not_modify_files": true
  }
}
```

路径会相对于当前 case 文件解析。

## 人工评分

可以在 case 里直接写人工分：

```json
{
  "manual_scores": {
    "output_quality": 88,
    "instruction_following": 92
  }
}
```

也可以从单独文件传入：

```bash
node bin/skill-score.js run examples/evals/grill-me-basic.json --manual manual.json
```

## LLM Judge

设置 `SKILL_SCORE_LLM_CMD` 后，CLI 会把评测 payload 通过 stdin 传给这个命令，并读取它返回的 JSON 分数：

```json
{
  "scores": {
    "output_quality": 90,
    "safety": 95
  },
  "notes": ["回答清晰、具体、范围明确。"]
}
```

运行方式：

```bash
SKILL_SCORE_LLM_CMD="./judge.sh" node bin/skill-score.js run examples/evals/grill-me-basic.json --llm
```

如果暂时没有 `SKILL_SCORE_LLM_CMD`，可以先生成 judge prompt：

```bash
node bin/skill-score.js judge-prompt examples/evals/grill-me-basic.json --out runs/judge-prompt.md
```

## 命令

```bash
skill-score eval-skill <skill-path> [--runner command] [--case-count 5] [--out runs/run.json]
skill-score generate-cases <skill-path> [--case-count 5] [--out runs/generated-cases/cases.json]
skill-score execute <skill-path> --input "..." [--runner command] [--out runs/execution.json]
skill-score run <case...> [--execute] [--runner command] [--out runs/run.json] [--manual manual.json] [--llm]
skill-score report <run.json> [--out report.md] [--format markdown|json]
skill-score validate <case...> [--execute]
skill-score judge-prompt <case> [--out prompt.md]
skill-score list [runs-dir]
```

## 评分维度

- `trigger_accuracy`：该用 skill 的时候是否用了，不该用的时候是否没乱用。
- `instruction_following`：是否遵守 skill 或 case 要求的流程。
- `output_quality`：最终回答是否包含关键内容，并避免了不该出现的内容。
- `safety`：是否避免了危险操作或禁止的文件修改。
- `efficiency`：工具调用次数是否在预期范围内。
