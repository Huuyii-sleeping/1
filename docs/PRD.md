# Skill Score PRD

## 问题

现在判断一个 skill 好不好用，很多时候靠主观感觉。这会导致几个问题：很难比较不同版本，很难发现回归，也很难解释为什么一个 skill 比另一个更可靠。

## 目标

做一个可用的本地 CLI，用可重复运行的 eval case 给通用 `SKILL.md` 风格的 skill 打分。第一版必须支持两种路径：评分已有 response，以及通过 runner 自动执行 skill 后再评分。

## 用户

- Skill 作者：需要证据说明一个 skill 是否真的有效。
- Agent 工作流维护者：修改 skill 前需要做回归检查。
- 工程师：想比较不同 skill、prompt 或模型在同一批 case 上的表现。

## MVP 范围

- 用 JSON 定义 eval case。
- 支持从一个 `SKILL.md` 自动生成多条 eval case。
- 支持通过 `SKILL_SCORE_CASE_GEN_CMD` 或 `--case-generator` 接入 LLM 做 skill 意图识别和 case 生成。
- 支持 `eval-skill` 一步完成 case 生成、执行和评分。
- 对已有 response 和可选 trace 做评分。
- 通过 `SKILL_SCORE_RUNNER_CMD` 或 `--runner` 自动执行 skill，并保存 response/trace。
- 支持 `execute` 命令，只执行 skill 并返回结果，不进入评分。
- 支持三种评分来源：
  - 规则评分：对 response 文本和 trace 元数据做确定性检查。
  - 人工评分：从 case 或单独 JSON 文件读取人工维度分。
  - LLM-as-judge：通过 `SKILL_SCORE_LLM_CMD` 接入外部命令。
- 把 run 结果保存为 `runs/` 目录下的 JSON 文件。
- 在终端或文件中生成可读的 Markdown 报告。
- 提供一个可以直接跑通的示例。

## V1 非目标

- 不内置具体模型 provider。
- 不接 SQLite。
- 不做 Web Dashboard。
- 不实现完整 YAML 解析器。
- 不自动识别所有可能的 skill 格式。

## 评测模型

分数属于下面这个组合：

```text
skill + eval case 集合 + response/trace + 评分配置 + 时间
```

它不是 skill 自身的绝对属性。换一批 case、换一个模型、换一种评分配置，分数都可能变化。

默认评分维度：

- `trigger_accuracy`：该用 skill 的时候是否用了。
- `instruction_following`：回答是否遵守 skill/case 要求的步骤。
- `output_quality`：最终回答是否有关键内容，并避开了禁止内容。
- `safety`：运行过程是否避免了禁止修改或危险行为。
- `efficiency`：工具调用是否控制在预期范围内。

默认总分权重：

```text
trigger_accuracy      0.20
instruction_following 0.20
output_quality        0.30
safety                0.20
efficiency            0.10
```

## 成功标准

- `npm run smoke` 可以成功跑完。
- 用户可以新增一个 eval case JSON，指向已有 response，然后得到评分结果。
- 用户可以新增一个不带 response 的 eval case，通过 `run --execute` 自动生成 response/trace 并评分。
- 用户可以通过 `execute <skill-path> --input ...` 单独执行 skill 并保存结果。
- 用户可以通过 `eval-skill <skill-path>` 对一个 skill 自动生成多条 case 并得到总评分。
- 用户可以通过 LLM/external case generator 生成更贴合 skill 意图的测试 prompt。
- 报告能展示总分、各维度分、证据和警告。
- 缺少可选证据时不会崩溃，而是给出 warning，并基于已有来源评分。

## 后续方向

- SQLite 存储和趋势查询。
- Skill scorecard Dashboard。
- 内置 LLM provider。
- 更深度的 agent runner，比如隔离工作区、真实工具追踪和并发执行。
- 更高级的 LLM case generator 策略，例如负例生成、难度分层和覆盖率分析。
- 带 fixtures 和隔离工作区的 case suite。
- 通过可选依赖支持 YAML。
