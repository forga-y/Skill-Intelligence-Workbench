# Skill Intelligence — 产品架构与业务能力设计

> **文档类型**：具体业务产品架构设计  
> **版本**：1.1  
> **状态**：架构基线草案  
> **适用范围**：Skill Intelligence 产品  
> **配套文档**：[Business Agent Application 基础架构设计](./business-agent-application-architecture.md)

---

## 1. 文档定位

本文定义 Skill Intelligence 作为一个具体 AI 业务产品的产品定位、业务模块、领域对象、专业能力体系、工作流组织方式、Artifact 成果模型、前后端交互和产品演进边界。

本文不负责定义所有 AI 产品共用的底层 Agent 基础设施。通用任务执行、Agent Runtime 接入、异步 Worker、持久化适配、安全治理和可观察性等工程规范，统一由配套的 **Business Agent Application 基础架构设计**定义。

### 1.1 产品目标

Skill Intelligence 当前以 Skill 生态为主要研究对象，围绕 Skill 的发现、导入、理解、分析、比较、重建、验证、优化和衍生创作提供业务能力。

产品不应被设计成一个“分析 Skill 的大 Skill”，也不应只是一个把多个 Prompt 串起来的 Agent 聊天界面。

它应该是一个可组合的专业研究与创作产品：

- 用户可以围绕一个或多个研究对象创建业务任务。
- 专业能力具有明确职责、输入输出和可验证结果。
- 多个专业能力可以组合成不同工作流。
- 工作流可以按需执行、暂停、恢复、跳过、重跑和分支。
- 每个有业务价值的中间成果都可以独立保存、查看、版本化和复用。
- 用户可以从已有成果直接开始新的业务任务，不必重复执行完整流程。
- 前端能够展示真实的业务阶段、执行状态、输入来源、成果和用户决策。
- 后续可以扩展到网站、软件项目、视觉作品、图片、视频等研究对象，而不必重写通用执行基础设施。

### 1.2 设计原则

1. **业务目标优先**：以用户要完成的研究、比较、创建或验证任务组织产品，而不是以 Skill 文件或 Agent 数量组织产品。
2. **能力独立、流程组合**：专业能力独立定义，工作流负责组合，不将某一条业务流程固化为唯一执行链。
3. **语义与实现分离**：Capability 描述“能做什么”，Executor 描述“如何实现”。
4. **Skill 不等于 Capability**：Skill 是专业指令、方法、知识和资源载体；不是所有能力的统一包装。
5. **流程可选择**：用户可以只执行某一项能力或某一阶段，也可以运行完整工作流。
6. **成果资产化**：中间成果不只是运行日志或聊天文本，而是可引用、可验证、可版本化的 Artifact。
7. **用户可见阶段与底层执行粒度分离**：产品界面展示用户能理解的阶段，内部可以由多个原子能力完成。
8. **结构化状态优先**：业务状态、执行状态和成果不能依赖聊天记录或前端临时状态。
9. **专业方法可演进**：Skill、Capability、Workflow 和 Artifact Schema 均应有版本和兼容策略。
10. **先验证再抽象**：先建设真实业务中稳定复用的能力，不提前建设通用市场、复杂画布或万能 Agent。

### 1.3 非目标

当前阶段不建设：

- 面向所有行业的通用 Agent 平台。
- 面向用户的任意 Workflow 可视化编排器。
- 所有能力都必须由 Agent 或 LLM 执行的系统。
- 一个拥有无限自主权、可以自行改变整个业务流程的万能 Agent。
- 把每个 Prompt 片段、每个内部推理动作都拆成独立 Skill 的体系。
- 将聊天记录作为任务状态、研究成果或唯一审计依据。
- 在产品业务代码中直接绑定某个 Agent Runtime 的私有协议。

---

## 2. 产品边界与业务模块

### 2.1 产品与基础架构的边界

Skill Intelligence 是一个具体业务产品。它拥有自己的：

- 产品信息架构和用户体验。
- 业务领域模型和业务规则。
- 研究对象及其版本模型。
- 业务任务类型和工作流定义。
- 专业 Capability、Skill、Tool 使用策略。
- Artifact 类型、Schema 和质量标准。
- 业务评估方法与产品级权限规则。

它复用 Business Agent Application 提供的通用工程能力：

- Task 执行基础设施和异步调度。
- Workflow 执行接口与状态持久化机制。
- Agent Provider 契约和 Runtime Adapter。
- Tool 执行边界、Session 管理和事件转换。
- Artifact 存储基础服务（业务 Artifact 类型仍由本产品定义）。
- 日志、Trace、资源预算、权限执行和审计基础能力。

产品可以依赖基础架构提供的接口，但基础架构不能反向依赖 Skill Intelligence 的业务模型。

### 2.2 业务模块建议

| 产品模块 | 用户目标 | 主要业务能力 |
|---|---|---|
| Explore / Discovery | 发现值得研究的对象 | 搜索、筛选、来源解析、相似对象发现 |
| Library | 管理研究对象和来源版本 | 导入、收藏、版本记录、元数据管理 |
| Research | 理解一个或多个对象 | 结构分析、领域分析、能力提取、机制研究 |
| Compare | 比较多个对象 | 维度归一化、差异分析、优劣评估 |
| Create | 基于研究成果进行重建或创作 | 规划、组合、生成、编辑 |
| Evaluate | 验证成果是否达到目标 | 静态检查、运行测试、质量评估 |
| Workspace | 管理项目、任务和执行过程 | Task、Workflow Run、Artifact、Trace、待处理事项 |

以上是产品信息架构，不代表必须拆成独立服务或独立部署模块。

### 2.3 产品入口不等于工作流

同一个产品入口可能启动不同工作流；同一个工作流也可以被多个入口调用。

例如：

- 用户在 Research 中选择“结构分析”，只运行结构相关能力。
- 用户在 Research 中选择“完整研究”，运行多个研究阶段。
- 用户在 Compare 中选择已有研究成果，直接开始比较，不重新研究所有对象。
- 用户在 Create 中引用已有 Capability Model 和 Domain Model，直接进入重建。
- 用户在 Artifact 详情页选择“基于此成果创建任务”。
- 用户在 Workspace 中恢复等待输入或人工确认的任务。
- 用户独立执行某个 Capability，用于快速验证或局部补充。

因此，业务入口负责表达用户意图；Application Use Case 将用户意图转换为 Task、Workflow Definition 选择、输入准备和 Artifact 引用。

---

## 3. 核心领域概念

产品代码、API、数据库和 UI 中应保持以下概念一致。

### 3.1 Research Subject

研究对象，是被导入、发现、分析或比较的对象。

当前主要是 Skill 或 Skill Repository。未来可以扩展为网站、代码仓库、图片、视频或其他专业资产。

研究对象与某次分析结果分离。对象可以有多个来源版本，也可以被多次分析。

### 3.2 Source / Subject Version

记录研究对象的来源与版本快照。

建议保存：

- 来源类型和来源地址。
- 上游版本、Commit SHA、发布版本或抓取时间。
- 导入时间。
- 原始内容摘要或校验和。
- 解析器版本。
- 用户本地修改与上游原始内容的关系。

同一个研究对象的新版本不应覆盖历史版本。历史 Artifact 必须能够追溯其分析时使用的来源版本。

### 3.3 Project

Project 是用户组织相关研究对象、Task 和成果的工作空间。

Project 不等于 Workflow，也不应该承载 Agent Runtime 的内部状态。

### 3.4 Task

Task 表示用户希望完成的一项业务工作，例如：

- 研究一个 Skill。
- 分析一个 Skill 的目录与结构。
- 比较多个 Skill。
- 基于已有研究成果重建一个 Skill。
- 验证一个生成的 Skill。
- 对一组对象生成综合研究报告。

一个 Task 可以启动一个或多个 Workflow Run，也可以引用已有 Artifact。Task 不等于 Workflow Run。

### 3.5 Workflow Definition / Workflow Run

- **Workflow Definition**：可版本化的流程模板，声明节点、依赖、条件、输入输出、执行策略和人工决策点。
- **Workflow Run**：某个 Workflow Definition 版本的一次实际执行，保存输入快照、节点执行记录、状态、事件和 Artifact 引用。

运行实例必须绑定创建时使用的 Definition 版本。定义更新不应静默改变已经运行的实例。

### 3.6 Node / Step Run

- **Node** 描述一个逻辑步骤：做什么、需要什么输入、产生什么输出。
- **Step Run** 描述该 Node 在某次 Workflow Run 中的实际执行：使用了哪个 Executor、执行状态、尝试次数、输出和错误。

Node 是可复用定义；Step Run 是执行记录。

### 3.7 Capability

Capability 是对“系统能够完成什么事情”的稳定语义描述，是专业能力目录和复用体系的主要单位。

例如：

- `repository.inspect`
- `skill.structure.analyze`
- `skill.domain.extract`
- `skill.capability.extract`
- `skill.compare`
- `skill.package.validate`

Capability 不等于 Skill、Agent、Tool 或 Workflow。它可以由 Function、Domain Service、Tool、Agent Task、外部服务或子工作流实现。

### 3.8 Skill

Skill 是可按需加载的专业指令、知识、方法、约束、参考资料和可选脚本集合，用于指导 Agent 完成特定专业任务。

Skill 可以被多个 Agent Task 或 Capability 实现引用；一个 Agent Task 也可以组合多个 Skill。

Skill 不是产品级 Workflow，也不应该直接修改 Task 或 Workflow 状态。

### 3.9 Tool

Tool 是可调用的具体操作，例如获取仓库信息、下载文件、读取文件、搜索资料、执行受控命令、读写存储等。

Tool 必须有明确输入输出、权限、错误和执行记录。Tool 不必包含完整专业方法论。

### 3.10 Agent / Agent Task

Agent 是完成特定智能任务的执行单元。Agent Task 必须有明确目标、输入、输出 Schema、可用 Skill、可用 Tool、上下文范围、执行预算和停止条件。

Agent 负责节点内部的智能工作，不负责跨业务阶段的整体推进。

### 3.11 Executor

Executor 是 Capability 或 Workflow Node 的具体执行实现。它可以是：

- 普通 Python Function。
- Domain/Application Service。
- Tool Executor。
- Agent Executor。
- Human Interaction Executor。
- External Service Adapter。
- Sub-workflow Executor。

同一个 Capability 可以拥有多个 Executor 实现。

### 3.12 Artifact

Artifact 是可被后续业务引用的结构化成果或文件资产，例如结构清单、领域模型、能力模型、研究报告、比较报告、重建方案、Skill 包和验证报告。

Artifact 不是某个 Workflow Run 的私有临时变量，也不等于文件本身。文件只是存储载体；Artifact 是带有业务类型、Schema、版本、来源和权限的成果对象。

---

## 4. 能力拆分与组合规范

这是 Skill Intelligence 产品的核心设计。

### 4.1 不要把大 Skill 机械拆成一堆小 Skill

原始“大 Skill”通常混合了多种不同职责：

- 业务流程推进。
- 专业知识和判断标准。
- 文件读取和数据获取。
- 结构化分析。
- 结果校验。
- 结果持久化。
- 用户确认和阶段跳转。

这些职责不能全部通过拆分 `SKILL.md` 解决。

应先识别稳定的业务能力，再决定每个能力由哪种实现承担。

### 4.2 三种不同的拆分粒度

| 粒度 | 定义 | 典型实现 | 是否通常独立展示 |
|---|---|---|---|
| 原子操作 | 低层、可组合的操作 | Function、Tool、Service | 通常不展示 |
| 原子专业能力 | 有独立目标、输入输出和质量标准的专业工作 | Capability + 一个或多个 Executor | 可以展示 |
| 用户可见阶段 | 面向用户心智和业务目标的阶段 | Workflow Node / Stage，可组合多个 Capability | 通常展示 |

例如“基础结构分析”可以是一个用户可见阶段，内部调用：

1. 获取研究对象文件清单。
2. 解析 Skill Manifest。
3. 识别目录和文件结构。
4. 分类资源文件。
5. 形成结构分析结果。
6. 校验结果完整性。

其中部分是 Function / Tool，部分是专业 Capability。用户不需要被迫理解每个底层操作。

### 4.3 Capability 拆分判断标准

一个候选工作是否应该成为独立 Capability，应综合判断：

1. **独立目标**：它是否有清晰、可描述的完成目标？
2. **明确契约**：输入和输出是否可以稳定定义？
3. **可独立验证**：能否设计独立的质量检查或测试？
4. **复用价值**：是否可能被多个 Workflow、业务入口或产品使用？
5. **实现可替换**：是否存在不同实现方式，且业务语义保持一致？
6. **独立演进**：它是否有独立的版本、维护或质量改进需求？
7. **成果价值**：是否会产生值得保存和复用的结果？
8. **用户决策价值**：是否需要单独确认、编辑或重新执行？

不要仅因为一段 Prompt 很长、某一步推理复杂或代码文件很多，就将其拆成独立 Capability。

### 4.4 Skill 的拆分判断

适合独立 Skill 的内容通常具备：

- 相对完整、可复用的专业方法论。
- 明确的适用范围和边界。
- 可供 Agent 按需加载的专业知识。
- 稳定的执行步骤、判断标准或输出约束。
- 可能被多个 Agent Task 复用。

不适合单独成为 Skill 的内容：

- 单条 Prompt 片段。
- 一个简单字段转换规则。
- 单次内部推理动作。
- 纯文件读取或 API 调用。
- 某个 Workflow 的状态流转规则。
- 只在一个节点内部使用且没有独立专业价值的临时说明。

### 4.5 Capability、Skill、Agent、Tool 的关系

```text
Workflow Definition
    |
    +-- Workflow Node
            |
            +-- Capability Requirement
                    |
                    +-- Capability Resolver
                            |
                            +-- Executor
                                    |
                                    +-- Function / Domain Service
                                    |
                                    +-- Tool
                                    |
                                    +-- Agent Task
                                    |       |
                                    |       +-- Skill A
                                    |       +-- Skill B
                                    |       +-- Allowed Tools
                                    |       +-- Knowledge
                                    |
                                    +-- External Adapter
                                    |
                                    +-- Sub-workflow
```

关键规则：

- Workflow Node 描述流程中的逻辑步骤。
- Capability 描述该步骤需要完成的专业工作。
- Executor 是实现该能力的具体执行方式。
- Skill 为 Agent 提供专业方法和知识。
- Tool 提供可调用操作。
- Agent Runtime 执行受限的智能任务。
- Artifact 保存可复用成果。

一个 Workflow Node 可以调用一个或多个 Capability；一个 Capability 可以被多个 Workflow Node 复用；一个 Skill 可以被多个 Agent Task 使用；一个 Capability 也可以完全不依赖 Skill。

### 4.6 Capability 多实现

同一个 Capability 可以有不同 Executor。

例如 `skill.structure.analyze`：

- 静态解析实现：适用于结构规则明确、无需模型推理的部分。
- Agent 分析实现：适用于含义判断、复杂结构解释。
- 混合实现：先静态提取事实，再由 Agent 解释和归纳。

再例如 `repository.inspect`：

- Git Provider 实现。
- 本地 Git 实现。
- 上传 ZIP 实现。

Workflow 依赖 Capability 的稳定契约，而不是直接绑定某个 Python 类、Agent 名称或文件路径。

实现选择由 Resolver / Policy 负责，可考虑输入来源、兼容性、安全权限、执行环境、质量、成本、延迟和用户选择。

---

## 5. Capability Specification

每个正式注册的 Capability 至少应有一份定义。

建议字段：

| 字段 | 说明 |
|---|---|
| `capability_id` | 稳定标识，例如 `skill.structure.analyze` |
| `name` | 展示名称 |
| `description` | 能力目标与边界 |
| `domain` | 所属业务领域 |
| `input_schema` | 输入契约 |
| `output_schema` | 输出契约 |
| `implementation_refs` | 可用 Executor 实现 |
| `version_policy` | 能力版本策略 |
| `requirements` | 环境、权限、输入等要求 |
| `quality_checks` | 结果质量检查 |
| `tags` | 检索与分类标签 |
| `status` | Draft / Active / Deprecated 等 |

### 5.1 示例

```yaml
capability_id: skill.structure.analyze
name: Skill Structure Analysis
description: Analyze the directory and resource structure of a Skill package.
domain: skill-research

input_schema:
  type: object
  required:
    - subject_version_ref
  properties:
    subject_version_ref:
      type: string
    file_inventory_ref:
      type: string

output_schema:
  type: object
  required:
    - structure_summary
    - resource_inventory
  properties:
    structure_summary:
      type: object
    resource_inventory:
      type: array
    findings:
      type: array

implementation_refs:
  - id: static-structure-analyzer
    executor_type: function
  - id: agent-structure-analyzer
    executor_type: agent

quality_checks:
  - schema-valid
  - source-files-traceable
  - required-sections-present
```

此示例表达能力契约，不限定具体 YAML 注册系统或运行时实现。

### 5.2 执行结果必须结构化

后续节点不能依赖解析 Agent 的自由文本来推断业务字段。

每个 Capability 的执行结果应包含：

- 结构化输出。
- 输出 Schema 版本。
- Artifact 引用。
- 执行状态。
- 来源和证据引用。
- 警告与不确定项。
- 质量检查结果。
- Executor / Skill / Model 等执行元数据（适用时）。

---

## 6. Workflow 业务设计规范

### 6.1 Workflow 是业务流程定义，不是 Skill 集合

Workflow Definition 负责声明：

- 业务阶段和节点。
- 节点之间的数据依赖与控制依赖。
- 输入输出契约。
- 条件分支、并行和汇聚。
- 人工确认和补充输入。
- 跳过、失败、重试和超时策略。
- Artifact 产出和引用方式。
- 可见阶段与展示元数据。

Skill 只提供 Agent 执行所需的专业知识与方法，不负责业务流程控制。

### 6.2 一个用户可见阶段可以组合多个底层能力

例如用户看到“基础结构分析”：

```text
用户可见阶段：基础结构分析
    |
    +-- repository.fetch
    |
    +-- file.inventory
    |
    +-- manifest.parse
    |
    +-- skill.structure.analyze
    |
    +-- structure.result.validate
    |
    +-- Artifact: SkillStructureReport
```

底层能力可以独立执行、测试和复用，但 UI 不必把每个低层操作都显示成一个主阶段。

### 6.3 典型业务工作流

以下是业务示例，不意味着产品必须将其实现成一条固定的大流程。

#### A. Research Workflow

```text
Prepare Subject
    |
    +-- Inspect Source
    |
    +-- Analyze Structure
    |
    +-- Extract Domain
    |
    +-- Extract Capabilities
    |
    +-- Analyze Execution Mechanism
    |
    +-- Evaluate Quality
    |
    +-- Assemble Research Artifacts
```

可产出：

- Source Snapshot
- File Inventory
- Structure Report
- Domain Model
- Capability Model
- Execution Model
- Quality Assessment
- Research Summary

用户可以只执行其中某个阶段。

#### B. Comparison Workflow

```text
Select Subjects
    |
    +-- Resolve Existing Artifacts
    |
    +-- Identify Missing Dimensions
    |
    +-- Analyze Missing Dimensions
    |
    +-- Normalize Comparison Data
    |
    +-- Compare
    |
    +-- Produce Comparison Report
```

优先复用已有、仍然适用的 Artifact，只补齐缺失维度，不强制重新运行所有研究能力。

#### C. Creation Workflow

```text
Select Existing Artifacts
    |
    +-- Validate Artifact Compatibility
    |
    +-- Define Creation Goal
    |
    +-- Plan
    |
    +-- Build / Generate
    |
    +-- Review
    |
    +-- Produce Creation Artifact
```

Creation 可以直接从已有研究成果开始，不必重新执行 Research。

#### D. Evaluation Workflow

```text
Select Target Artifact
    |
    +-- Validate Package Structure
    |
    +-- Run Static Checks
    |
    +-- Run Controlled Tests
    |
    +-- Evaluate Against Criteria
    |
    +-- Produce Evaluation Report
```

### 6.4 数据依赖与控制依赖

必须区分：

- **数据依赖**：节点需要上游节点产生的数据或 Artifact。
- **控制依赖**：节点必须等待某个步骤完成或条件满足，但不一定消费其输出。

不能仅通过节点排列顺序或共享一个巨大 State 来隐式表达依赖。

### 6.5 跳过、重跑与阶段恢复

跳过节点前必须验证：

- 是否允许跳过。
- 后续节点所需输入是否已经存在。
- 是否有兼容版本的 Artifact 可引用。
- 是否需要生成明确的空结果或跳过标记。
- 跳过是否会影响质量状态。

重跑节点时必须明确：

- 使用原输入还是最新输入。
- 使用原 Executor 还是新实现。
- 是否沿用原 Skill / Model 配置。
- 是否产生新的 Artifact 版本。
- 下游 Artifact 是否需要标记过期或重新计算。

不得静默覆盖旧成果。

### 6.6 工作流版本

Workflow Definition 发布后应形成不可变版本。新版本只影响新创建的 Workflow Run。

长期运行的实例需要记录 Definition 版本、输入快照和节点定义版本。迁移运行实例必须显式执行，并校验旧状态和 Artifact 是否兼容。

---

## 7. Artifact 成果资产体系

### 7.1 Artifact 的定位

Artifact 是跨阶段、跨任务复用的核心机制。

它不是：

- Agent 的聊天回复。
- Workflow State 中的临时字段。
- 某个节点私有的 JSON。
- 单纯的文件路径。

Artifact 是带业务语义、类型、Schema、版本、来源和权限的成果资产。

### 7.2 建议核心属性

| 属性 | 说明 |
|---|---|
| `artifact_id` | 全局唯一标识 |
| `type` | Artifact 类型 |
| `schema_version` | 内容结构版本 |
| `name` | 展示名称 |
| `content_ref` | 结构化内容或文件存储引用 |
| `source_type` | 用户输入、Tool、Agent、Workflow 等 |
| `source_ref` | 来源对象引用 |
| `producer_task_id` | 产生它的 Task |
| `producer_run_id` | 产生它的 Workflow Run |
| `producer_step_run_id` | 产生它的 Step Run |
| `version` | Artifact 版本 |
| `checksum` | 内容摘要 |
| `created_by` | 创建者 |
| `visibility` | 权限与可见范围 |
| `validation_status` | 验证状态 |
| `metadata` | 标签、领域等元信息 |

### 7.3 Artifact 类型

初期可定义：

- `SubjectSnapshot`
- `FileInventory`
- `SkillStructureReport`
- `SkillDomainModel`
- `SkillCapabilityModel`
- `SkillExecutionModel`
- `SkillQualityAssessment`
- `SkillResearchReport`
- `SkillComparisonReport`
- `SkillCreationPlan`
- `SkillPackage`
- `SkillEvaluationReport`

类型应按业务语义定义，不要为每个临时中间字段创建一个 Artifact 类型。

### 7.4 Artifact 生命周期

建议状态：

- `DRAFT`：尚未确认或验证。
- `VALIDATED`：通过指定验证。
- `PUBLISHED`：可被其他业务正式引用。
- `SUPERSEDED`：已有更新版本。
- `ARCHIVED`：归档。
- `INVALIDATED`：因来源变化、错误或规则变化而失效。

Agent 已经生成不等于 Artifact 已经验证。

### 7.5 来源与版本追踪

必须能够回答：

- 基于哪个研究对象和来源版本？
- 由哪个 Task、Workflow Run 和 Step Run 产生？
- 使用了哪个 Capability 和 Executor 版本？
- 使用了哪些 Skill 版本？
- 是否使用模型或外部工具？
- 是否经过人工修改？
- 是否通过验证？
- 当前是否仍适用于目标任务？

### 7.6 跨任务复用

```text
Research Task
    |
    +-- Structure Artifact v1
    +-- Domain Model v1
    +-- Capability Model v2
            |
            +-- Comparison Task
            |
            +-- Creation Task
            |
            +-- Evaluation Task
```

新任务引用 Artifact ID 和版本，不复制聊天文本，也不依赖原 Workflow Run 的内部 State。

---

## 8. 产品交互与执行可视化

### 8.1 前端展示真实业务事实

前端围绕用户目标展示：

- Project 和 Task。
- Workflow Run 及业务阶段。
- 阶段状态、进度和可执行操作。
- 当前阶段的输入来源。
- 产出的 Artifact。
- 待用户确认或补充的信息。
- 错误、重试和恢复信息。
- Agent / Tool Trace 的可展开细节。

前端不应自行决定 Workflow 的真实状态，也不应把聊天记录作为唯一执行数据。

### 8.2 两级执行可视化

建议采用两级视图：

**业务阶段视图（默认）**

面向普通用户，展示清晰的阶段名称、状态、结果摘要和下一步操作。

**执行细节视图（按需展开）**

面向高级用户或调试场景，展示内部 Capability、Executor、Skill 版本、Agent Session、Tool Call、模型调用、耗时、Token 和错误信息。

这既能让用户看到系统在做什么，又避免把几十个底层节点全部暴露在主界面。

### 8.3 阶段状态与用户操作

建议 UI 识别：

- 未开始。
- 等待执行。
- 执行中。
- 等待用户输入。
- 等待人工确认。
- 已完成。
- 已失败。
- 已跳过。
- 已取消。

用户操作应提交为后端命令，例如：

- Start
- Pause
- Resume
- Retry
- Skip
- Cancel
- SubmitInput
- Approve
- Reject
- RerunWithConfig

后端负责权限、状态转换、输入契约和依赖校验。前端展示服务端返回的最新状态。

### 8.4 执行事件

后端应发布可供 UI 消费的结构化事件，例如：

- `workflow.started`
- `step.started`
- `step.progress`
- `agent.execution.started`
- `tool.call.started`
- `tool.call.completed`
- `artifact.created`
- `approval.required`
- `step.completed`
- `step.failed`
- `workflow.paused`
- `workflow.completed`

事件用于实时更新界面和追踪执行过程，但事件流不能替代权威的持久化状态。

---

## 9. 产品级安全与质量要求

### 9.1 外部 Skill 不可信

导入的 Skill、脚本、Reference 和仓库内容都应视为不可信输入。

- 不自动执行导入 Skill 中的脚本。
- Skill 文本不能覆盖系统级安全策略。
- 外部内容不能直接获得 Tool 权限。
- 对文件系统、网络、环境变量和密钥访问设置边界。
- 执行脚本必须经过受控环境和权限检查。
- 保留来源、版本和内容摘要。
- 对 Prompt Injection 风险进行隔离和审查。

### 9.2 证据与结论分离

研究型 Artifact 应尽可能区分：

- 原始事实。
- 来源证据。
- 推断结论。
- 置信度或不确定项。
- 待验证假设。

不能把 Agent 的推测直接标记为已验证事实。

### 9.3 质量评估

Capability 和 Artifact 应定义适合自身业务的质量标准。

例如结构分析可以检查：

- 文件清单是否完整。
- 结论是否能追溯到源文件。
- Manifest 解析是否成功。
- 结构分类是否符合 Schema。
- 缺失信息是否明确标记。

质量标准不应只依赖模型自评。尽可能结合静态规则、确定性校验、测试和人工审查。

---

## 10. 推荐的产品代码组织

以下是逻辑边界示例，不要求第一阶段创建所有目录。

```text
skill-intelligence/
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── features/
│   │   │   ├── discovery/
│   │   │   ├── library/
│   │   │   ├── research/
│   │   │   ├── comparison/
│   │   │   ├── creation/
│   │   │   ├── evaluation/
│   │   │   └── workspace/
│   │   ├── components/
│   │   ├── api/
│   │   └── shared/
│   └── ...
│
├── backend/
│   └── app/
│       ├── product/
│       │   ├── discovery/
│       │   ├── library/
│       │   ├── research/
│       │   ├── comparison/
│       │   ├── creation/
│       │   └── evaluation/
│       │
│       ├── capabilities/
│       │   ├── definitions/
│       │   ├── implementations/
│       │   ├── registry/
│       │   └── resolver/
│       │
│       ├── workflows/
│       │   ├── definitions/
│       │   ├── research/
│       │   ├── comparison/
│       │   ├── creation/
│       │   └── evaluation/
│       │
│       ├── artifacts/
│       │   ├── types/
│       │   ├── schemas/
│       │   └── policies/
│       │
│       └── integration/
│           └── business_agent_application/
│
├── skills/
│   ├── skill-structure-analysis/
│   │   ├── SKILL.md
│   │   ├── references/
│   │   ├── scripts/
│   │   └── assets/
│   └── ...
│
├── docs/
│   ├── product-architecture.md
│   ├── capability-catalog.md
│   ├── workflow-catalog.md
│   ├── artifact-catalog.md
│   └── decisions/
│
└── README.md
```

### 10.1 目录组织约束

- `product/` 存放本产品的业务用例和领域规则。
- `capabilities/` 存放本产品注册的能力定义及其业务实现。
- `workflows/` 存放本产品的 Workflow Definition。
- `artifacts/` 存放本产品的 Artifact 类型和 Schema。
- `skills/` 存放可移植的专业 Skill 资源。
- `integration/` 负责将产品业务模块接入通用基础架构。

不要在产品仓库内复制一套通用 Agent Runtime、Worker、Provider Adapter 或基础任务引擎。

---

## 11. 产品实施路线

### Phase 1：验证核心业务闭环

- 确定研究对象、来源版本和 Task 基本模型。
- 实现少量高价值 Capability。
- 实现一个 Research Workflow。
- 定义关键 Artifact 类型与 Schema。
- 前端展示业务阶段、状态和成果。
- 支持查看执行失败和基础重试。

目标不是建设完整平台，而是验证“能力独立、流程组合、成果复用”的产品方向。

### Phase 2：验证能力复用

- 实现 Comparison Workflow。
- 复用 Research Artifact。
- 支持只补齐缺失研究维度。
- 支持独立执行 Capability。
- 引入 Capability 多实现和受控 Resolver。
- 增加 Capability 级质量检查。

### Phase 3：验证成果驱动的业务扩展

- 实现 Creation 和 Evaluation Workflow。
- 支持从 Artifact 直接创建 Task。
- 支持 Artifact 版本、来源追踪和失效判断。
- 支持阶段级重跑和下游影响识别。
- 增加用户确认与补充输入节点。

### Phase 4：扩展研究对象与专业领域

- 扩展非 Skill 研究对象。
- 抽取跨领域通用 Capability。
- 保持领域专属 Artifact 和 Workflow 独立。
- 以真实复用需求推动基础架构演进。

---

## 12. 关键架构决策

| 设计问题 | 决策 |
|---|---|
| 产品核心组织方式 | 业务模块 + Task + Workflow + Capability + Artifact |
| 能力复用单位 | Capability |
| 专业知识载体 | Skill |
| 具体操作 | Tool / Function / Service |
| 智能执行 | 受限 Agent Task |
| 流程组织 | 版本化 Workflow Definition |
| 执行实现 | Executor，可替换 |
| 中间与最终成果 | Artifact |
| UI 默认粒度 | 用户可理解的业务阶段 |
| 内部可观察粒度 | Capability / Executor / Agent / Tool |
| 业务流程是否强制串行 | 否，按输入契约与依赖组织 |
| 是否强制完整跑研究流程 | 否，允许独立执行和成果复用 |
| 是否由 Agent 自主决定全局流程 | 否，默认由 Workflow 控制 |
| 是否建设通用可视化编排器 | 暂不建设 |

---

## 13. 最终架构定义

**Skill Intelligence 是一个以专业 Capability 为复用单位、以 Workflow Definition 组合业务流程、以受限 Agent Task 执行智能工作、以 Artifact 管理跨任务成果的可组合业务型 AI 产品。**

产品负责定义自己的业务目标、领域规则、专业能力、工作流和成果语义；通用 Business Agent Application 基础架构负责提供可替换的执行、调度、持久化、治理和可观察性能力。

核心目标是：

**业务入口灵活、专业能力独立、流程按需组合、执行过程可见、成果跨任务复用、产品与基础设施边界清晰。**
