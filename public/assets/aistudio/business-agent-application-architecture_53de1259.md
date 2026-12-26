# Business Agent Application — 可复用业务 Agent 应用基础架构

> **文档类型**：跨业务产品的应用基础架构设计规范  
> **版本**：1.1  
> **状态**：架构基线草案  
> **适用范围**：需要构建业务型 Agent 产品的应用  
> **配套文档示例**：[Skill Intelligence 产品架构与业务能力设计](./skill-intelligence-product-architecture.md)

---

## 1. 文档定位

本文定义一套可被不同 AI 业务产品复用的应用基础架构，规范应用分层、依赖方向、任务生命周期、Workflow 执行边界、Agent Runtime 接入、能力契约、异步执行、持久化、安全、可观察性和测试策略。

本文不是通用 Agent Runtime 的设计，也不是某个具体业务产品的领域模型。

不同产品应独立实现自己的：

- Domain：业务领域与核心规则。
- Application Use Cases：业务用例。
- Workflow Definitions：业务流程定义。
- Capabilities：业务能力语义及其实现。
- Skills：专业指令、方法和知识资源。
- Tools：业务可调用的操作。
- Knowledge：领域知识及检索资源。
- Artifacts：产品专属成果类型和 Schema。

基础架构提供可复用的执行与工程能力，但不替业务产品决定业务规则。

### 1.1 核心目标

建立一套可复用、可扩展、可治理的 Business Agent Application 基础架构，使多个业务产品能够共享：

- API 接入和应用用例组织方式。
- Task 生命周期与异步执行机制。
- Workflow Runner 接口与执行状态管理。
- Agent Provider 接入契约及 Adapter。
- Tool / Skill / Knowledge 的受控接入机制。
- Artifact 的通用存储和引用基础服务。
- 日志、事件、Trace、资源预算和审计能力。
- 统一的测试、错误处理和工程规范。

### 1.2 核心设计原则

1. **业务与 Agent 解耦**：Domain 不依赖 Pi、OpenCode 或其他具体 Agent Runtime。
2. **流程与执行解耦**：Workflow 负责业务阶段编排，Agent Runtime 负责受限智能任务执行。
3. **接口与实现分离**：通过 Protocol / Port 定义稳定契约，通过 Adapter 接入具体实现。
4. **能力语义与实现分离**：Capability 不等于 Skill、Tool 或 Agent。
5. **任务与执行状态分离**：Task、Workflow Run / State、Agent Session 分别管理。
6. **依赖方向明确**：核心业务不依赖具体框架、数据库 SDK 或外部服务。
7. **异步任务可靠**：支持幂等、重试、取消、恢复和状态一致性。
8. **执行可观察**：可以从业务 Task 追踪到 Workflow、Agent、Tool 和 Artifact。
9. **最小权限**：Agent、Skill、Tool 和 Executor 只获得完成当前任务所需的权限。
10. **渐进式建设**：采用模块化单体，按真实业务需求扩展，不提前建设通用平台。

### 1.3 非目标

第一阶段不建设：

- 通用 Agent Runtime 或模型执行引擎。
- Agent 插件市场或复杂注册中心。
- 多租户 Agent 调度平台。
- 复杂多 Agent 自主协作框架。
- 面向所有业务的万能 Workflow DSL。
- 过度抽象的动态插件系统。
- 没有业务依据的微服务拆分。
- 对 Pi、OpenCode 或 LangGraph 已有能力的重复实现。

---

## 2. 总体架构

### 2.1 架构模式

采用：

**分层架构 + 模块化单体 + 依赖倒置 + Adapter**

推荐技术方向：

- Python：后端语言。
- FastAPI：HTTP API 接入。
- Pydantic：请求、响应和结构化数据契约。
- Python Protocol：接口抽象。
- Workflow Engine：可替换的流程编排实现。
- Agent Provider：统一 Agent Runtime 接入契约。
- Worker：长任务异步执行。
- Repository / Storage / Messaging：基础设施端口及其实现。

LangGraph 可以作为 Workflow Runtime 的一种实现候选；Pi、OpenCode 可以作为 Agent Provider 的具体 Adapter。它们是可替换的技术实现，不应成为 Domain 或 Application 的直接依赖。

### 2.2 逻辑分层

```text
Presentation Layer
    React / Web UI
    FastAPI / API Schemas
          |
          v
Application Layer
    Use Cases
    Application Services
    Task Management
    Workflow Runner Contract
          |
          v
Domain Layer
    Entities
    Value Objects
    Domain Services
    Domain Events
          |
          v
Orchestration Layer
    Workflow Definitions
    Workflow Runner
    State / Node Dispatch
    Execution Control
          |
          +---------------------------+
          |                           |
          v                           v
Agent Integration Layer       Non-Agent Executors
    Provider Contracts         Function / Tool / Human
    Adapter                    External Service
    Session / Events            Domain/Application Service
          |
          v
Capability Integration
    Capability Contracts / Resolver
    Skills / Tools / Knowledge
          |
          v
Infrastructure Layer
    Database / Cache / Queue
    Object Storage / External Services
    Logging / Metrics / Tracing
```

以上是逻辑职责图，不要求每一层单独部署。Domain 作为业务核心，必须保持对技术框架的独立性。

### 2.3 各层职责

#### Presentation Layer

负责：

- HTTP API。
- 请求参数校验和响应映射。
- 身份认证与授权入口。
- SSE / WebSocket 等流式交互入口。
- API Schema。

不负责复杂业务逻辑、Workflow Node 调度或 Agent Runtime 通信。

#### Application Layer

负责：

- Use Case。
- Application Service。
- Task 创建、查询、取消和操作命令。
- Workflow Runner 调用。
- 事务边界。
- 权限检查与业务操作协调。
- Domain 与基础设施端口的组织调用。

不负责 Agent Runtime 的底层通信。

#### Domain Layer

负责：

- Entities。
- Value Objects。
- Domain Services。
- Domain Events。
- Domain Exceptions。
- 业务不变量和合法状态转换规则。

不依赖 FastAPI、LangGraph、数据库 SDK 或 Agent Runtime。

#### Orchestration Layer

负责：

- Workflow Definition 加载与版本绑定。
- Workflow State。
- Node 调度。
- 条件路由、并行和汇聚。
- 人工等待和中断。
- 暂停、恢复、取消和重试控制。
- Workflow / Step Run 事件。

不负责具体 Agent Runtime 的通信实现，也不直接管理业务数据库连接。

#### Agent Integration Layer

负责：

- Agent Provider Contract。
- Runtime Adapter。
- Execution 管理。
- Session 生命周期映射。
- 事件转换。
- Runtime 能力声明。
- 错误、超时和取消映射。

不负责业务 Task 生命周期和跨阶段流程判断。

#### Capability Integration

负责将业务 Capability、Skill、Tool 和 Knowledge 接入执行体系。

通用基础架构可以定义契约和接入机制，但 Capability 的业务语义、Skill 内容和 Knowledge 资源由具体产品负责。

#### Infrastructure Layer

负责：

- Database。
- Cache。
- Message Queue。
- Object Storage。
- External Service Client。
- Logging / Metrics / Tracing。

不决定业务规则。

---

## 3. 依赖方向与架构约束

### 3.1 推荐依赖关系

```text
API
 |
 v
Application Use Case
 |
 +-- Domain
 |
 +-- Task Repository Contract
 |
 +-- Workflow Runner Contract
 |       |
 |       v
 |   Workflow Engine Adapter
 |       |
 |       v
 |   Agent Provider Contract
 |       |
 |       v
 |   Pi / OpenCode / Other Adapter
 |
 +-- Message Publisher Contract
         |
         v
     Infrastructure
```

### 3.2 依赖规则

1. Domain 不依赖其他技术层。
2. Application 可以依赖 Domain 和抽象契约。
3. Workflow Engine 依赖 Executor / Provider 契约，不依赖具体业务 Executor。
4. Agent Adapter 实现统一 Provider 契约。
5. Infrastructure 实现 Repository、Storage、Queue 等端口。
6. API 不直接调用 Workflow Engine 内部 Node。
7. Workflow Node 不直接依赖数据库 SDK。
8. Agent Runtime 不直接修改业务 Task 状态。
9. 外部 Runtime 的协议、对象和异常不能泄漏到业务核心。
10. 依赖通过 Bootstrap / Composition Root 组装。

### 3.3 依赖倒置不是“每个类都要接口”

只对存在真实替换需求、跨模块边界或测试隔离价值的依赖建立 Protocol。

不要为了形式给每个简单函数、数据对象和内部类都创建接口。抽象应稳定、可理解，并且有明确的消费者。

---

## 4. 核心通用概念与生命周期

### 4.1 Task

Task 是业务层面的任务实体，表达用户希望完成的一项业务工作。

通用 Task 基础设施负责：

- 创建、查询、取消。
- 业务任务状态记录。
- 关联 Project / Workflow Run。
- 记录执行版本和错误摘要。
- 关联输入和输出 Artifact。
- 提供合法状态转换。

Task 不等同于 Workflow Run，也不等同于 Agent Session。

Task 状态应由明确状态机控制，例如：

```text
PENDING
   |
   v
QUEUED
   |
   v
RUNNING
   |
   +--> WAITING_INPUT
   |
   +--> WAITING_APPROVAL
   |
   +--> COMPLETED
   |
   +--> FAILED
   |
   +--> CANCELLED
```

具体产品可以扩展状态，但必须定义合法转换和状态语义。

### 4.2 Workflow Definition

Workflow Definition 是可版本化的流程模板，描述节点、依赖、条件、并行、等待、人工决策和子流程。

它应包含：

- `workflow_id`
- `version`
- `input_schema`
- `output_schema`
- `nodes`
- `edges`
- `policies`
- `metadata`

Definition 发布后应不可变。修改流程时创建新版本。

### 4.3 Workflow Run

Workflow Run 是某个 Workflow Definition 版本的一次实际执行。

至少记录：

- Definition ID 和版本。
- 所属 Task 或调用来源。
- 本次输入快照。
- 运行状态。
- 节点执行记录。
- 事件序列。
- Artifact 引用。
- Checkpoint 引用。
- 暂停、恢复、取消和失败信息。

运行实例默认绑定创建时的 Definition 版本。

### 4.4 Workflow Node / Step Run

Node 是流程定义中的逻辑步骤；Step Run 是某次运行中的执行实例。

Node 描述做什么、需要什么、产生什么；Step Run 记录本次执行方式、状态、尝试次数、输出和错误。

同一个 Node Definition 可以被多个 Workflow Definition 复用，也可以在多个 Workflow Run 中分别执行。

### 4.5 Executor

Executor 是完成节点工作的具体实现，例如：

- Python Function。
- Application / Domain Service。
- Tool Executor。
- Agent Task Executor。
- Human Interaction Executor。
- External Service Adapter。
- Sub-workflow Executor。

Workflow Engine 通过稳定 Executor Contract 调用它，不直接导入具体业务实现。

### 4.6 Agent Session

Agent Session 表示某个 Runtime 中的会话上下文和会话标识。

负责：

- Runtime Session ID 映射。
- 会话恢复能力。
- Agent 对话上下文引用。
- Runtime 特定会话元数据。

一个 Task 可以关联多个 Agent Session；一个 Workflow Run 也可能在不同节点创建不同 Agent Session。

### 4.7 三者关系

```text
Task
 |
 +-- Workflow Run A
 |      +-- Step Runs
 |      +-- Checkpoints
 |      +-- Artifacts
 |
 +-- Workflow Run B
 |      +-- Step Runs
 |      +-- Artifacts
 |
 +-- Agent Sessions
        +-- Runtime Session A
        +-- Runtime Session B
```

Task 管业务目标和生命周期；Workflow Run 管流程执行；Agent Session 管 Agent Runtime 的会话上下文。三者不能合并。

---

## 5. Workflow Runner 契约与执行边界

### 5.1 Workflow Engine 不等于业务系统

Workflow Engine 负责执行流程定义，不负责：

- 创建产品业务对象。
- 决定业务规则。
- 直接修改 Domain Entity。
- 管理 Agent Runtime 私有通信协议。
- 将所有节点强制变成 Agent Node。

Application 通过 Workflow Runner Contract 启动、查询、暂停、恢复和取消流程。

### 5.2 Workflow Runner 接口示意

```python
from typing import Protocol

class WorkflowRunner(Protocol):
    async def start(
        self,
        request: "WorkflowStartRequest",
    ) -> "WorkflowRunRef":
        ...

    async def get_status(
        self,
        run_id: str,
    ) -> "WorkflowRunStatus":
        ...

    async def resume(
        self,
        request: "WorkflowResumeRequest",
    ) -> "WorkflowRunRef":
        ...

    async def cancel(
        self,
        run_id: str,
    ) -> None:
        ...
```

接口应表达稳定业务语义，不泄漏具体编排框架的内部 State 或 Graph 对象。

### 5.3 Node Definition

Node Definition 至少声明：

- `node_id`
- `node_type`
- `executor_ref` 或 `capability_ref`
- `input_schema`
- `output_schema`
- `input_mapping`
- `dependencies`
- `condition`
- `retry_policy`
- `timeout_policy`
- `failure_policy`
- `skip_policy`
- `metadata`

Node Definition 描述逻辑，不保存某次运行状态。

### 5.4 数据依赖与控制依赖

必须区分：

- **数据依赖**：节点需要上游输出或 Artifact。
- **控制依赖**：节点必须等待另一个节点完成或满足条件，但不消费其输出。

节点输入应通过显式 Input Mapping 获得，不依赖任意共享 State 字段。

### 5.5 节点类型

可逐步支持：

| 类型 | 用途 |
|---|---|
| Function Node | 纯计算、格式转换、校验 |
| Tool Node | 调用外部工具或内部服务 |
| Agent Node | 执行需要模型推理的任务 |
| Human Node | 等待用户确认、选择或补充信息 |
| Condition Node | 根据数据或规则分支 |
| Parallel / Join | 并发执行和结果汇聚 |
| Wait Node | 等待时间、事件或回调 |
| Sub-workflow Node | 调用另一个 Workflow Definition |

节点类型是执行与控制语义，不意味着每一种都要有独立复杂框架。

### 5.6 Workflow State 与 Checkpoint

Workflow State 只保存流程执行所需的数据，建议区分：

- Input。
- Context。
- Intermediate Results。
- Decisions。
- Status。
- Output。
- Artifact References。

不要把完整业务数据库对象、密钥或大文件二进制内容放入 State。大文件通过 Storage 引用传递。

Checkpointer 负责 Workflow 执行状态的保存和恢复；Task Repository 负责业务 Task 生命周期。两者不能混淆。

### 5.7 暂停、恢复与人工决策

人工输入和审核必须建模为明确的等待状态和业务命令。

典型流程：

```text
RUNNING
   |
   v
WAITING_FOR_INPUT / WAITING_APPROVAL
   |
   v
用户提交输入或决策
   |
   v
服务端校验与记录事件
   |
   v
READY
   |
   v
RUNNING
```

用户操作不能直接修改 Workflow 内部变量。恢复前应重新校验权限、输入 Schema、Workflow 版本和依赖条件。

### 5.8 失败、重试与跳过

失败策略至少区分：

- `RETRY`：暂时性网络、限流等错误。
- `FAIL`：不可恢复输入或业务错误。
- `SKIP`：仅当输出契约允许且后续依赖满足时。
- `WAIT`：等待人工或外部事件。
- `COMPENSATE`：对已经发生的外部副作用执行补偿。

重试策略应定义最大次数、退避、可重试错误分类、幂等键和结果复用策略。

不能因为节点超时就假设远端操作没有成功。

### 5.9 版本隔离

- Workflow Definition 发布后不可变。
- Workflow Run 创建时绑定版本。
- Step Run 记录节点定义版本。
- 新版本只影响新建 Run。
- 运行中实例迁移必须显式执行并校验兼容性。

---

## 6. Agent Provider：Runtime 统一接入

### 6.1 设计目标

Agent Provider 是基础架构的重要扩展边界。

采用：

**Protocol + Adapter + Factory / Registry**

上层只依赖稳定 Provider Contract，不直接依赖 Pi、OpenCode 或其他 Runtime 的 API、SDK 和事件格式。

### 6.2 不要把所有 Runtime 能力压缩成一个 execute()

执行、会话和事件应分别建模。

```text
AgentProvider
    |
    +-- Execution
    |     +-- execute()
    |     +-- stream()
    |     +-- cancel()
    |
    +-- Session
    |     +-- create()
    |     +-- resume()
    |     +-- get_status()
    |
    +-- Events
    |     +-- Message
    |     +-- ToolCall
    |     +-- ApprovalRequired
    |     +-- Completed
    |     +-- Failed
    |
    +-- Capabilities
          +-- streaming
          +-- session_resume
          +-- cancellation
          +-- approval
```

不是所有 Runtime 都支持全部能力。可选能力应通过 Capability Declaration 声明，不能假设所有 Adapter 完全一致。

### 6.3 Provider Contract 示意

```python
from typing import Protocol, AsyncIterator

class AgentProvider(Protocol):
    async def execute(
        self,
        request: "AgentRequest",
    ) -> "AgentResponse":
        ...

    def stream(
        self,
        request: "AgentRequest",
    ) -> AsyncIterator["AgentEvent"]:
        ...

    async def cancel(
        self,
        execution_id: str,
    ) -> None:
        ...
```

Session 可以作为独立 Protocol，避免强迫所有 Provider 实现不支持的能力。

### 6.4 统一数据契约

#### AgentRequest

- `request_id`
- `session_ref`（可选）
- `messages` 或任务指令。
- `execution_config`
- `context`
- `capability_refs`
- `allowed_tools`
- `skill_refs`
- `timeout`
- `budget`
- `output_schema`

#### AgentResponse

- `execution_id`
- `session_ref`
- `status`
- `output`
- `artifact_refs`
- `usage`
- `metadata`
- `error`

#### AgentEvent

- `event_id`
- `execution_id`
- `event_type`
- `timestamp`
- `payload`

公共契约只表达跨 Runtime 的稳定语义。Runtime 特有数据放在 Adapter 内部模型或受控扩展字段中。

### 6.5 Adapter 职责

Adapter 负责：

1. 转换统一 Request。
2. 调用具体 Runtime。
3. 转换 Response。
4. 统一事件格式。
5. 映射 Session 生命周期。
6. 映射异常、超时和取消。
7. 声明 Runtime 能力。

Adapter 不负责：

- 创建业务 Task。
- 判断业务流程下一阶段。
- 修改业务 Domain Entity。
- 决定业务结果是否合格。
- 绕过 Artifact Service 保存业务成果。

### 6.6 Factory / Registry

Registry 负责 Provider 注册与查找；Factory 负责根据配置创建实例。

不要一开始建设复杂动态插件市场。先通过配置和代码注册满足真实接入需求。

---

## 7. Capability、Skill、Tool、Knowledge 接入规范

### 7.1 Capability 是语义抽象

Capability 描述“系统能完成什么”，而不是某个实现类型。

一个 Capability 可以由：

- Function / Domain Service。
- Tool。
- Agent Task。
- 一个或多个 Skill 支持的 Agent。
- 外部服务 Adapter。
- 子工作流。

实现。

基础架构可以提供 Capability Contract、Registry 和 Resolver 的通用机制；具体 Capability 定义由业务产品维护。

### 7.2 Skill

Skill 是可按需加载的专业指令、方法、知识、约束、参考资料和可选脚本集合。

建议 Skill 资源结构：

```text
skill-name/
├── SKILL.md
├── references/
├── scripts/
└── assets/
```

Skill 子系统可以负责：

- 发现与注册。
- Manifest / 元信息解析。
- 来源与版本记录。
- 按需加载。
- References / Scripts / Assets 解析。
- 兼容性和依赖检查。
- 安全审查。
- 向 Agent Runtime 提供受控 Skill Context。

Skill 不负责整个业务 Task 生命周期，也不直接控制 Workflow Engine。

### 7.3 Tool

Tool 是可调用的实际操作，例如文件读取、数据库查询、外部 API、搜索、受控代码执行和业务数据写入。

Tool 必须定义：

- 输入输出 Schema。
- 权限范围。
- 超时与资源限制。
- 错误类型。
- 幂等要求（适用时）。
- 执行审计信息。

Tool 不应默认拥有整个应用的数据库 Session 或无限系统权限。

### 7.4 Knowledge

Knowledge 是专业信息和检索资源，例如文档、结构化数据、向量索引、领域知识和外部知识源。

Skill 描述如何工作；Knowledge 提供工作所需的信息。

### 7.5 组合关系

```text
Workflow Node
    |
    +-- Capability Requirement
            |
            +-- Executor
                    |
                    +-- Function / Service
                    |
                    +-- Tool
                    |
                    +-- Agent Task
                    |       +-- Skill
                    |       +-- Tool Access
                    |       +-- Knowledge
                    |
                    +-- External Adapter
                    +-- Sub-workflow
```

不要把所有能力都抽象成 Tool，也不要让 Skill 直接控制业务流程引擎。

---

## 8. Artifact 与 Storage 基础服务

### 8.1 Artifact 与文件的区别

Artifact 是带有业务语义、版本、来源和权限的成果对象；文件只是存储载体。

Artifact 可以是：

- 数据库中的结构化 JSON。
- Markdown 报告。
- 文件包。
- 图片、视频或其他二进制文件。
- 多个子 Artifact 组成的集合。

### 8.2 基础架构职责

基础架构提供：

- Artifact 持久化接口。
- 内容存储接口。
- Artifact 引用与读取。
- Schema 版本元数据保存。
- 来源与生产者引用。
- 权限校验入口。
- 内容摘要与校验和。
- 大文件对象存储适配。

具体 Artifact 类型、业务 Schema、验证规则和生命周期由产品定义。

### 8.3 Artifact 基础字段

可提供通用字段：

- `id`
- `type`
- `schema_version`
- `content_ref`
- `version`
- `checksum`
- `source_type`
- `source_ref`
- `producer_task_id`
- `producer_run_id`
- `producer_step_run_id`
- `created_by`
- `visibility`
- `metadata`

不要将所有业务特定字段塞入通用 Artifact 表。业务内容应通过类型化 Schema 管理。

---

## 9. Task 与异步执行架构

### 9.1 长任务不占用 API 请求生命周期

推荐执行模式：

```text
User
 |
 v
FastAPI
 |
 v
Application Use Case
 |
 +-- Create Task
 |
 +-- Publish Task Command / Event
          |
          v
      Message Queue
          |
          v
        Worker
          |
          v
    Workflow Runner
          |
          v
    Executor / Agent Provider
```

API 负责接收请求、创建 Task 和返回任务引用；Worker 负责异步执行；Workflow Engine 负责流程推进；Agent Provider 负责 Agent Runtime 通信。

### 9.2 Worker 职责

- 消费任务消息。
- 加载 Task 和 Workflow 输入。
- 启动或恢复 Workflow。
- 处理执行异常。
- 更新 Task 生命周期状态。
- 处理重试和取消。
- 记录执行结果与关联引用。

Worker 不重复实现 Workflow 逻辑。

### 9.3 可靠性机制

必须设计：

1. 幂等执行。
2. 消息重复投递处理。
3. 任务超时。
4. 执行取消。
5. 失败重试和退避。
6. 死信处理（采用消息队列时）。
7. 任务恢复。
8. 并发控制。
9. 执行锁或租约。
10. Task / Workflow 状态一致性。

当 Task 数据提交和消息投递涉及不同存储时，可采用 Transactional Outbox，避免数据库提交成功但消息发送失败。

第一阶段可以使用较简单的队列或后台任务方案，但必须保持任务管理、流程执行和消息投递的职责边界。

### 9.4 Checkpointer 与 Task Repository

二者职责不同：

- Task Repository：业务任务生命周期和业务状态。
- Workflow Checkpointer：流程执行状态、节点恢复和中断续跑。

不能把 Checkpoint 当成业务 Task 的唯一记录，也不能把 Task 表当成 Workflow 内部 State。

---

## 10. 安全与执行治理

Agent Runtime 可能调用工具、读取文件和操作外部系统，必须建立统一安全边界。

### 10.1 权限控制

至少考虑：

- Tool 级权限。
- 文件系统访问范围。
- 外部命令执行权限。
- 网络访问权限。
- 外部 API 权限。
- 敏感数据访问权限。
- 用户 / Project / Task 级访问范围。

### 10.2 人工确认

对高风险或不可逆操作设置人工确认，例如：

- 删除文件。
- 修改重要业务数据。
- 对外发布。
- 发送消息。
- 执行高风险命令。
- 产生付费或外部副作用的操作。

普通 Agent 消息不能等同于真正的授权操作。授权必须由服务端验证并记录。

### 10.3 资源控制

- 执行超时。
- 最大 Agent 迭代次数。
- Token / 成本预算。
- 并发限制。
- Tool 调用限制。
- 重试次数。
- 存储资源限制。

### 10.4 密钥管理

- 不在 Prompt 中暴露密钥。
- 不将密钥放入 Workflow State。
- 不将密钥写入普通日志或 Trace。
- 通过安全配置或密钥管理机制提供凭据。
- Tool 仅获得完成任务所需的凭据范围。

### 10.5 外部 Skill 与内容安全

外部 Skill、脚本、仓库文件和检索内容均视为不可信输入。

- 不自动执行导入 Skill 的脚本。
- 脚本执行必须经过受控环境。
- Skill 内容不能覆盖系统安全策略。
- 限制文件、网络和环境变量访问。
- 对 Prompt Injection 内容进行隔离。
- 记录来源、版本和内容摘要。

### 10.6 审计

记录必要的：

- Task ID。
- Workflow ID / Run ID。
- Agent Provider。
- Agent Execution ID。
- Tool Call ID。
- 权限判定和人工授权。
- 执行结果、错误和异常。
- 资源使用情况。

日志和 Trace 必须脱敏，避免记录凭据和不必要的用户数据。

---

## 11. 可观察性与事件规范

### 11.1 关联标识

建议建立关联链：

```text
request_id
    |
    v
task_id
    |
    v
workflow_run_id
    |
    v
step_run_id
    |
    v
agent_execution_id
    |
    v
tool_call_id
```

所有日志、事件和 Trace 尽可能携带相关关联标识。

### 11.2 事件模型

统一事件至少包含：

- `event_id`
- `event_type`
- `occurred_at`
- `task_id`
- `workflow_run_id`（适用时）
- `step_run_id`（适用时）
- `execution_id`（适用时）
- `payload`
- `schema_version`

事件应表达已经发生的事实，不应只表达前端希望呈现的临时状态。

### 11.3 事件与持久化状态

事件流可用于：

- UI 实时更新。
- 执行追踪。
- 审计。
- 调试和诊断。

但事件流不能替代权威状态存储。前端重连后应能够通过 API 获取当前 Task、Workflow Run 和 Step Run 的完整状态快照。

### 11.4 基础日志与指标

基础日志：

- 请求日志。
- Task 日志。
- Workflow Node 日志。
- Agent 执行日志。
- Tool 调用日志。
- Adapter 错误日志。

基础指标：

- Task 成功率和失败率。
- 平均执行时间。
- Workflow / Step 耗时。
- Agent 调用次数。
- Token 和成本。
- Tool 调用次数。
- 重试次数。
- 等待人工处理的时长。

---

## 12. 推荐项目目录结构

采用模块化单体。目录是职责边界，不代表每个目录都必须立即创建。

```text
business-agent/
├── frontend/
│
├── backend/
│   ├── pyproject.toml
│   ├── .env.example
│   ├── alembic.ini
│   │
│   └── src/app/
│       ├── api/
│       │   ├── routes/
│       │   ├── schemas/
│       │   ├── dependencies.py
│       │   └── middleware/
│       │
│       ├── application/
│       │   ├── use_cases/
│       │   ├── services/
│       │   ├── commands/
│       │   ├── queries/
│       │   └── contracts/
│       │
│       ├── domain/
│       │   ├── entities/
│       │   ├── value_objects/
│       │   ├── services/
│       │   ├── events/
│       │   └── exceptions.py
│       │
│       ├── orchestration/
│       │   ├── contracts/
│       │   ├── engine/
│       │   ├── definitions/
│       │   ├── runtime/
│       │   ├── nodes/
│       │   ├── state/
│       │   └── events/
│       │
│       ├── agents/
│       │   ├── contracts/
│       │   ├── adapters/
│       │   │   ├── pi/
│       │   │   └── opencode/
│       │   ├── sessions/
│       │   ├── events/
│       │   ├── registry.py
│       │   └── factory.py
│       │
│       ├── capabilities/
│       │   ├── contracts/
│       │   ├── registry/
│       │   └── resolver/
│       │
│       ├── skills/
│       │   ├── parser/
│       │   ├── loader/
│       │   ├── registry/
│       │   ├── versions/
│       │   └── security/
│       │
│       ├── artifacts/
│       │   ├── contracts/
│       │   ├── services/
│       │   ├── repositories/
│       │   └── storage/
│       │
│       ├── tasks/
│       │   ├── models.py
│       │   ├── repository.py
│       │   ├── service.py
│       │   ├── status.py
│       │   └── events.py
│       │
│       ├── workers/
│       │   ├── consumers/
│       │   ├── handlers/
│       │   └── bootstrap.py
│       │
│       ├── infrastructure/
│       │   ├── persistence/
│       │   ├── cache/
│       │   ├── messaging/
│       │   ├── storage/
│       │   ├── external/
│       │   └── observability/
│       │
│       ├── bootstrap/
│       │   ├── container.py
│       │   ├── providers.py
│       │   └── application.py
│       │
│       ├── config/
│       └── main.py
│
├── skills/
│   └── example-skill/
│       ├── SKILL.md
│       ├── references/
│       ├── scripts/
│       └── assets/
│
├── docs/
│   ├── architecture.md
│   ├── project-structure.md
│   ├── agent-provider-spec.md
│   ├── workflow-spec.md
│   ├── skill-spec.md
│   ├── task-lifecycle.md
│   ├── security-spec.md
│   ├── coding-standards.md
│   └── decisions/
│
├── scripts/
└── README.md
```

### 12.1 目录约束

- `domain/`：业务核心规则；具体产品可在自己的业务模块中组织。
- `application/`：用例组织、事务和跨模块协调。
- `orchestration/`：通用 Workflow 执行和编排契约。
- `agents/`：Agent Runtime 接入，不承担业务 Task 管理。
- `capabilities/`：能力契约、注册和解析机制。
- `skills/`：Skill 加载与管理机制；Skill 资源可独立存放。
- `tasks/`：通用 Task 生命周期。
- `workers/`：异步执行，不重复实现 Workflow。
- `artifacts/`：通用 Artifact / Storage 基础服务。
- `infrastructure/`：具体技术实现。
- `bootstrap/`：依赖组装，不承担业务逻辑。

不要为了目录整齐创建大量空目录。随着真实模块出现逐步建设。

---

## 13. 测试策略

建议建立四层测试：

| 测试类型 | 目标 |
|---|---|
| Unit Tests | 业务规则、状态转换、服务和独立模块 |
| Integration Tests | 数据库、队列、Storage 和外部服务集成 |
| Contract Tests | Agent Provider、Executor、Tool 等契约一致性 |
| Workflow Tests | 节点、路由、状态、恢复、失败和人工决策 |

重点测试：

1. Agent Provider 契约一致性。
2. 不同 Adapter 的 Request / Response 映射。
3. 流式事件转换。
4. Session 恢复能力。
5. Workflow 状态持久化。
6. Task 幂等性。
7. Worker 重试与异常恢复。
8. 人工审核后继续执行。
9. 取消操作。
10. 权限控制。
11. Artifact Schema 兼容。
12. Workflow 版本隔离。

Agent 输出具有非确定性。测试应尽量使用 Mock Provider 和固定输出验证业务流程，不应将所有测试建立在真实模型调用之上。

对重要 Agent Capability，可以增加基于固定样例集的 Evaluation，但 Evaluation 不应取代确定性契约测试。

---

## 14. 工程规范与设计模式

### 14.1 建议采用的模式

| 模式 | 使用位置 | 目的 |
|---|---|---|
| Dependency Inversion | 模块依赖边界 | 解耦具体实现 |
| Adapter | Agent / External Integration | 兼容不同 Runtime 和服务 |
| Strategy | Executor / Provider 选择 | 替换执行策略 |
| Factory | Provider 创建 | 统一实例构建 |
| Registry | Provider / Workflow / Capability 查找 | 统一发现 |
| Repository | 数据持久化 | 隔离存储实现 |
| Dependency Injection | Bootstrap | 统一依赖组装 |
| Observer / Event | 执行事件 | 传播状态事实和通知 |

### 14.2 工程约束

- Python Type Hints。
- Pydantic 数据契约。
- Protocol 接口抽象。
- 明确模块导入边界。
- 统一异常类型和错误编码。
- 统一结构化日志。
- 结构化配置。
- 统一命名规范。
- 避免循环依赖。
- 避免无意义 Base Class。
- 避免把外部 Runtime 类型泄漏到 Domain。
- 不为设计模式而创建没有实际职责的抽象层。
- 所有外部副作用都应考虑权限、超时、幂等和审计。

---

## 15. 技术选型与 ADR 机制

架构原则与具体技术选型应分开。

例如：

| 领域 | 候选实现 | 选择原则 |
|---|---|---|
| API | FastAPI | Python 生态、契约和异步支持 |
| Workflow Runtime | LangGraph / Temporal / 自建轻量 Runner | 根据状态持久化、控制流、恢复和运维需求验证 |
| Agent Runtime | Pi / OpenCode / 其他 Provider | 通过统一 Provider Contract 接入 |
| Database | PostgreSQL 等 | 事务、关系模型和运维成本 |
| Queue | Redis Queue / RabbitMQ / 其他方案 | 依据吞吐、可靠性和部署复杂度 |
| Object Storage | S3 兼容存储或本地适配 | 统一 Storage Contract |
| Streaming | SSE / WebSocket | 按交互方向和实时性要求选择 |

不应仅因为某框架流行就确定它是系统核心。每项重要技术决策应记录 ADR：

- 背景和问题。
- 候选方案。
- 决策。
- 选择理由。
- 代价与限制。
- 重新评估条件。

### 15.1 LangGraph 的定位

如果采用 LangGraph，应将其视为 Workflow Runner 的一种实现，而不是 Domain / Application 的核心模型。

产品业务代码不应直接依赖 LangGraph 的内部 State 类型、Node 对象或 Checkpointer 细节。

### 15.2 Pi / OpenCode 的定位

Pi、OpenCode 等应通过 Agent Provider Adapter 接入。

更换 Runtime 时，主要变化应集中在 Adapter、能力映射和配置，不应要求重写业务 Domain、Workflow Definition 或 Task 生命周期。

---

## 16. 渐进式实施路线

### Phase 1：最小可运行基础

目标：验证一个真实业务流程可以通过统一契约运行。

实现：

- FastAPI。
- Pydantic 契约。
- Application Use Case。
- 基本 Domain 边界。
- Task 基本模型。
- Workflow Runner Contract。
- 一个 Workflow Runtime 实现。
- Agent Provider Protocol。
- 至少一个 Agent Adapter。
- 基础持久化。
- 基础日志和错误处理。
- Adapter 契约测试。

先验证真实业务，不为所有未来可能性实现抽象。

### Phase 2：任务与流程可靠性

实现：

- Worker。
- 消息投递。
- Checkpointer。
- Task 生命周期管理。
- Session 管理。
- 事件流。
- 执行取消。
- 任务恢复。
- 幂等与重试。
- Workflow 版本隔离。

### Phase 3：能力与治理

实现：

- Capability Contract / Registry。
- Skill 解析和加载。
- Tool Contract 与权限。
- Knowledge 接入。
- Runtime 能力映射。
- 人工审核机制。
- 执行预算。
- 安全审计。
- Artifact 基础服务。

### Phase 4：多业务产品复用

通过第二个真实业务产品验证：

- 多 Domain。
- 多 Workflow。
- 跨产品复用基础执行设施。
- 产品专属 Capability 和 Artifact。
- 统一任务执行与可观察性。
- 必要时拆分独立 Worker 或服务。

只有当真实部署、团队协作、吞吐量或故障隔离需求出现时，才考虑微服务拆分。

---

## 17. 两份架构文档的职责关系

| 设计内容 | 产品架构文档 | 基础架构文档 |
|---|---|---|
| 产品定位和用户目标 | 定义 | 不定义 |
| 产品信息架构 | 定义 | 不定义 |
| 业务 Domain | 定义 | 只规定隔离原则 |
| Task 的业务含义 | 定义 | 定义通用生命周期机制 |
| Workflow 的业务内容 | 定义 | 定义执行契约和运行机制 |
| Capability 语义 | 定义具体能力 | 提供通用接入机制 |
| Skill 专业内容 | 定义与维护 | 定义加载和安全边界 |
| Tool 业务操作 | 定义具体工具 | 定义契约和执行治理 |
| Agent Runtime | 选择业务执行策略 | 定义 Provider / Adapter |
| Artifact 类型 | 定义业务类型和 Schema | 提供存储、引用和版本基础服务 |
| UI 阶段和交互 | 定义 | 提供状态与事件接口 |
| Worker / Queue | 使用 | 定义通用执行机制 |
| 安全和审计 | 定义业务风险与授权要求 | 定义通用治理机制 |
| 测试 | 定义业务质量标准 | 定义工程测试规范 |

### 17.1 依赖方向

```text
Skill Intelligence Product
    |
    +-- Product Domain
    +-- Product Use Cases
    +-- Product Workflow Definitions
    +-- Product Capabilities
    +-- Product Skills / Tools / Knowledge
    +-- Product Artifact Schemas
    |
    v
Business Agent Application Contracts
    |
    +-- Task Contract
    +-- Workflow Runner Contract
    +-- Agent Provider Contract
    +-- Executor Contract
    +-- Artifact / Storage Contract
    +-- Event / Observability Contract
    |
    v
Infrastructure Implementations
    |
    +-- Database
    +-- Queue
    +-- Object Storage
    +-- Workflow Runtime Adapter
    +-- Agent Runtime Adapters
```

基础架构不应引用 Skill Intelligence 的业务实体、Artifact 类型或 Workflow 名称。

### 17.2 新业务产品接入规则

新产品应：

1. 定义自己的 Domain 和业务用例。
2. 定义自己的 Task 类型或业务上下文。
3. 定义自己的 Workflow Definition。
4. 注册自己的 Capability。
5. 管理自己的 Skill / Tool / Knowledge。
6. 定义自己的 Artifact 类型和 Schema。
7. 通过基础架构契约使用 Task、Workflow、Agent、Storage 和 Observability。
8. 不复制一套新的通用 Agent Runtime 或任务执行引擎。

---

## 18. 最终架构原则

**1. Domain 不依赖 Agent。**  
业务核心不应该因为更换 Agent Runtime 而重写。

**2. Workflow 与 Runtime 解耦。**  
Workflow 通过稳定 Executor / Provider 契约调用执行能力。

**3. Agent Adapter 不负责业务。**  
它负责协议转换、通信、事件映射和 Runtime 生命周期能力。

**4. Task、Workflow State、Agent Session 独立管理。**  
分别代表业务任务、流程执行状态和 Agent 会话上下文。

**5. Capability、Skill、Tool、Knowledge 不混为一谈。**  
它们表达不同层次的语义和执行职责。

**6. Worker 不重复实现 Workflow。**  
Worker 负责异步执行，Workflow Runtime 负责流程推进。

**7. Checkpointer 不等于 Task Repository。**  
流程状态与业务任务生命周期分别管理。

**8. Infrastructure 不决定业务规则。**  
数据库、缓存、消息队列和 Runtime 都是可替换的技术实现。

**9. 依赖倒置服务于边界，不服务于形式。**  
只在有真实价值的地方建立抽象。

**10. 架构为业务服务，而不是业务为架构服务。**  
不提前建设复杂平台，不为了抽象而抽象，以真实业务需求驱动演进。

---

## 19. 最终架构定义

**Business Agent Application 是一套面向多个 AI 业务产品的可复用应用基础架构。它通过稳定的应用契约、任务生命周期、Workflow Runner、Agent Provider、Executor、Artifact、基础设施适配和可观察性机制，让不同产品共享工程执行能力，同时保持各自业务领域、专业能力和流程定义的独立性。**

核心目标：

**业务可独立演进、Agent 可替换、能力可接入、流程可恢复、执行可治理、系统可观察、基础设施可扩展。**
