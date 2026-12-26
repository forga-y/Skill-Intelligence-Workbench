export type Locale = 'en' | 'zh';

export interface Translations {
  brand: string;
  groups: {
    workspace: string;
    engine: string;
  };
  nav: {
    domains: string;
    subjects: string;
    archive: string;
    create: string;
    tasks: string;
    workflows: string;
    capabilities: string;
    skills: string;
    tools: string;
    telemetry: string;
  };
  actions: {
    newTask: string;
    inspect: string;
    launchResearch: string;
    structureOnly: string;
    validatePackage: string;
    importSkill: string;
    newDomain: string;
    bindExistingSkill: string;
    createSkillForDomain: string;
    analyzeSkill: string;
    approveAndContinue: string;
    reject: string;
    retry: string;
    skip: string;
    cancelTask: string;
    publishForReuse: string;
    createFromArtifact: string;
    runValidation: string;
    startCreation: string;
    saveToSkillLibrary: string;
    saveSnapshot: string;
    addNote: string;
    cancel: string;
    close: string;
    reloadDisk: string;
    registerSkill: string;
    refreshMetrics: string;
    launchTask: string;
    uploadNewVersion: string;
    launchThisWorkflow: string;
  };
  utility: {
    workspaceName: string;
    language: string;
  };
  launcher: {
    title: string;
    subtitle: string;
    intentLabel: string;
    intentResearch: string;
    intentResearchDesc: string;
    intentStructure: string;
    intentStructureDesc: string;
    intentValidate: string;
    intentValidateDesc: string;
    intentCreate: string;
    intentCreateDesc: string;
    subjectField: string;
    executorField: string;
    launching: string;
    openCreateHint: string;
  };
  domains: {
    listTitle: string;
    searchPlaceholder: string;
    emptyList: string;
    selectPrompt: string;
    problemsTitle: string;
    skillsTitle: string;
    noSkillsInDomain: string;
    artifactsTitle: string;
    noArtifactsInDomain: string;
    bindSkillPlaceholder: string;
    bindButton: string;
    modalTitle: string;
    fieldName: string;
    fieldDesc: string;
    fieldProblems: string;
    fieldProblemsHint: string;
    creating: string;
    skillsCountLabel: string;
    artifactsCountLabel: string;
    openInAnalysis: string;
  };
  tasks: {
    queueTitle: string;
    filterAll: string;
    filterReview: string;
    filterRunning: string;
    filterCompleted: string;
    filterFailed: string;
    emptyTitle: string;
    emptyBody: string;
    selectPrompt: string;
    viewStages: string;
    viewTrace: string;
    humanDecisionTitle: string;
    humanDecisionDesc: string;
    reviewNotePlaceholder: string;
    upstreamArtifacts: string;
    stagesTitle: string;
    outputsTitle: string;
    traceStepsTitle: string;
    traceWaterfallTitle: string;
    traceEventsTitle: string;
    noEvents: string;
    spanSkillLoaded: string;
    spanToolCall: string;
    spanAgentExec: string;
    inspectTrace: string;
    noTraceSpans: string;
  };
  subjects: {
    listTitle: string;
    searchPlaceholder: string;
    filesLabel: string;
    artifactsLabel: string;
    tabOverview: string;
    tabFiles: string;
    tabSource: string;
    executorStrategy: string;
    domainLabel: string;
    unassignedDomain: string;
    linkedArtifactsTitle: string;
    noArtifactsYet: string;
    importModalTitle: string;
    fieldName: string;
    fieldVersion: string;
    fieldDescription: string;
    fieldMarkdown: string;
    importing: string;
    noResults: string;
    versionLabel: string;
    checksumLabel: string;
    sourceLabel: string;
    tagsLabel: string;
    selectVersionLabel: string;
    newVersionModalTitle: string;
  };
  createSkill: {
    title: string;
    subtitle: string;
    modeDomain: string;
    modeArtifacts: string;
    modeDraft: string;
    domainField: string;
    noDomainOption: string;
    targetName: string;
    objective: string;
    sourceArtifacts: string;
    noArtifactsHint: string;
    draftMarkdownLabel: string;
    draftSuccessMsg: string;
    authorHint: string;
  };
  archive: {
    allTypes: string;
    allStatuses: string;
    searchPlaceholder: string;
    empty: string;
    colName: string;
    colType: string;
    colVersion: string;
    colSource: string;
    colStatus: string;
    colCreated: string;
    drawerTabReadable: string;
    drawerTabSchema: string;
    drawerTabProvenance: string;
    provenanceTitle: string;
    rawPayloadTitle: string;
    schemaTitle: string;
    schemaVersionLabel: string;
    schemaValidatedBadge: string;
    schemaRequiredLabel: string;
    schemaPropertiesTitle: string;
    notesTitle: string;
    notesEmpty: string;
    noteAuthorPlaceholder: string;
    notePlaceholder: string;
    factsHeading: string;
    inferencesHeading: string;
    uncertaintiesHeading: string;
    capabilitiesHeading: string;
    checksHeading: string;
    recommendationsHeading: string;
  };
  governance: {
    searchWorkflows: string;
    searchCapabilities: string;
    searchSkills: string;
    searchTools: string;
    workflowsDesc: string;
    workflowStagesTitle: string;
    workflowEmpty: string;
    capabilitiesDesc: string;
    skillsDesc: string;
    toolsDesc: string;
    allScopes: string;
    telemetryDesc: string;
    executorsLabel: string;
    checksLabel: string;
    nodesLabel: string;
    runsLabel: string;
    invocationsLabel: string;
    scopeLabel: string;
    timeoutLabel: string;
    idempotentLabel: string;
    dependenciesLabel: string;
    inputMappingLabel: string;
    failurePolicyLabel: string;
    skillModalTitle: string;
    skillIdField: string;
    skillDomainField: string;
    skillToolsField: string;
    skillBodyField: string;
    resourcesLabel: string;
    untrustedWarning: string;
    metricTasks: string;
    metricSuccess: string;
    metricArtifacts: string;
    metricAvgStep: string;
    metricToolCalls: string;
    metricTelemetry: string;
    metricAgentRuns: string;
    metricAvgAgentLatency: string;
    metricSkillInjections: string;
    recentEventsLabel: string;
    eventBreakdownLabel: string;
    tabAgentExecutions: string;
    tabToolLedger: string;
    tabSkillUsage: string;
    tabUiTelemetry: string;
    searchAgentRuns: string;
    searchToolCalls: string;
    searchSkillUsage: string;
    noAgentExecutions: string;
    noToolCalls: string;
    noSkillInvocations: string;
    systemInstructionLabel: string;
    promptInputLabel: string;
    outputSchemaLabel: string;
    agentOutputLabel: string;
    injectedSkillsLabel: string;
    linkedToolsLabel: string;
    injectionCountLabel: string;
    lastUsedLabel: string;
    recentSkillInjectionsLabel: string;
  };
  palette: {
    triggerLabel: string;
    placeholder: string;
    noResults: string;
    groupActions: string;
    groupNav: string;
    groupDomains: string;
    groupSkills: string;
    groupArtifacts: string;
    hintNavigate: string;
    hintSelect: string;
    hintClose: string;
  };
  ui: {
    backToDomains: string;
    backToSkills: string;
    backToTasks: string;
    viewGrid: string;
    viewList: string;
    viewTable: string;
    livePreview: string;
    markdownEditor: string;
    dagTitle: string;
    dagHint: string;
    schemaStripTitle: string;
    parallelBadge: string;
    pendingApprovalBanner: string;
    openReview: string;
    stepLabel: string;
    allSchemas: string;
    newDomainCardHint: string;
  };
  status: Record<string, string>;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    brand: 'Skill Intelligence',
    groups: {
      workspace: 'Workspace',
      engine: 'System Engine',
    },
    nav: {
      domains: 'Domains',
      subjects: 'Skill Analysis',
      archive: 'Artifacts & Schemas',
      create: 'Create Skill',
      tasks: 'Task Runs',
      workflows: 'Workflows',
      capabilities: 'Capabilities',
      skills: 'Skills (/skills)',
      tools: 'Tools',
      telemetry: 'Observability',
    },
    actions: {
      newTask: 'New Task',
      inspect: 'Inspect',
      launchResearch: 'Full Research',
      structureOnly: 'Structure Check',
      validatePackage: 'Validate',
      importSkill: 'Import Skill',
      newDomain: 'New Domain',
      bindExistingSkill: 'Assign Skill to Domain',
      createSkillForDomain: 'Create Skill in Domain',
      analyzeSkill: 'Analyze',
      approveAndContinue: 'Approve & Continue',
      reject: 'Reject',
      retry: 'Retry',
      skip: 'Skip',
      cancelTask: 'Cancel',
      publishForReuse: 'Publish Asset',
      createFromArtifact: 'Use in Create Skill',
      runValidation: 'Validate Package',
      startCreation: 'Synthesize Skill Workflow',
      saveToSkillLibrary: 'Save to /skills Library',
      saveSnapshot: 'Save Snapshot',
      addNote: 'Post Review Note',
      cancel: 'Cancel',
      close: 'Close',
      reloadDisk: 'Reload /skills',
      registerSkill: 'Register Skill',
      refreshMetrics: 'Refresh',
      launchTask: 'Launch Task',
      uploadNewVersion: 'New Version',
      launchThisWorkflow: 'Launch Workflow',
    },
    utility: {
      workspaceName: 'Core Skill Lab',
      language: 'Language',
    },
    launcher: {
      title: 'Launch Analysis Task',
      subtitle: 'Select an analysis goal and target Skill to run a schema-validated workflow.',
      intentLabel: 'Workflow Intent',
      intentResearch: 'Full Skill Research',
      intentResearchDesc: 'Inspect files, structure boundaries, domain & capability schemas, and quality verdict.',
      intentStructure: 'Structure Inspection',
      intentStructureDesc: 'Fast static parsing of snapshot files, frontmatter, and script boundaries.',
      intentValidate: 'Static Contract Validation',
      intentValidateDesc: 'Deterministic compliance & secret isolation check on a Skill package.',
      intentCreate: 'Create Custom Skill',
      intentCreateDesc: 'Open the standalone Skill Creation studio to author or synthesize a SKILL.md.',
      subjectField: 'Target Skill',
      executorField: 'Structure Analyzer Strategy',
      launching: 'Launching...',
      openCreateHint: 'Opens the standalone Create Skill studio where you can start from a Domain, researched Artifacts, or a clean draft.',
    },
    domains: {
      listTitle: 'Domains',
      searchPlaceholder: 'Filter domains or problems...',
      emptyList: 'No matching domains found.',
      selectPrompt: 'Select or create a Domain on the left to organize candidate Skills and problem scenarios.',
      problemsTitle: 'Core Domain Problems & Scenarios',
      skillsTitle: 'Associated Skills in Domain',
      noSkillsInDomain: 'No Skills assigned to this Domain yet. Assign an existing Skill below or import one directly.',
      artifactsTitle: 'Validated Domain Research Artifacts',
      noArtifactsInDomain: 'No research artifacts produced in this Domain yet.',
      bindSkillPlaceholder: 'Select an existing Skill to associate...',
      bindButton: 'Assign',
      modalTitle: 'Create Business / Technical Domain',
      fieldName: 'Domain Name',
      fieldDesc: 'Domain Scope Description',
      fieldProblems: 'Key Problem Scenarios (one per line)',
      fieldProblemsHint: 'Define concrete problems that Skills in this domain must solve.',
      creating: 'Creating...',
      skillsCountLabel: 'skills',
      artifactsCountLabel: 'artifacts',
      openInAnalysis: 'Open in Skill Analysis',
    },
    tasks: {
      queueTitle: 'Task Runs',
      filterAll: 'All',
      filterReview: 'Needs Review',
      filterRunning: 'Active',
      filterCompleted: 'Completed',
      filterFailed: 'Failed',
      emptyTitle: 'No tasks match this filter',
      emptyBody: 'Start from Domains or Skill Analysis to launch an orchestrated task.',
      selectPrompt: 'Select a task from the queue to monitor workflow stages and execution traces.',
      viewStages: 'Stages',
      viewTrace: 'Execution Trace',
      humanDecisionTitle: 'Human Review Gate',
      humanDecisionDesc: 'Inspect the schema-validated research artifacts below, then approve or reject.',
      reviewNotePlaceholder: 'Optional review note...',
      upstreamArtifacts: 'Produced Artifacts',
      stagesTitle: 'Workflow Stages',
      outputsTitle: 'Task Artifacts',
      traceStepsTitle: 'Step Run Records',
      traceWaterfallTitle: 'Execution Span Waterfall (Steps · Skills · Tools · Agent)',
      traceEventsTitle: 'Domain Event Stream',
      noEvents: 'No events recorded yet.',
      spanSkillLoaded: 'Skill Context',
      spanToolCall: 'Tool Call',
      spanAgentExec: 'Agent Runtime',
      inspectTrace: 'Inspect Payload',
      noTraceSpans: 'No runtime trace spans recorded for this task yet.',
    },
    subjects: {
      listTitle: 'Skills Under Study',
      searchPlaceholder: 'Filter skills...',
      filesLabel: 'files',
      artifactsLabel: 'artifacts',
      tabOverview: 'Overview & Artifacts',
      tabFiles: 'File Inventory',
      tabSource: 'SKILL.md',
      executorStrategy: 'Structure Strategy',
      domainLabel: 'Assigned Domain',
      unassignedDomain: 'Unassigned (Standalone Analysis)',
      linkedArtifactsTitle: 'Schema-Validated Artifacts for This Skill',
      noArtifactsYet: 'No artifacts generated for this Skill yet. Launch a research or structure run above.',
      importModalTitle: 'Import Skill for Analysis',
      fieldName: 'Skill Name',
      fieldVersion: 'Version Label',
      fieldDescription: 'Description',
      fieldMarkdown: 'SKILL.md Content',
      importing: 'Importing...',
      noResults: 'No matching skills found.',
      versionLabel: 'Version',
      checksumLabel: 'Checksum',
      sourceLabel: 'Source',
      tagsLabel: 'Tags',
      selectVersionLabel: 'Active Snapshot',
      newVersionModalTitle: 'Upload New Snapshot Version',
    },
    createSkill: {
      title: 'Create Custom Skill',
      subtitle: 'Build a clean, portable SKILL.md independently from a Domain problem, researched Artifacts, or a direct draft.',
      modeDomain: 'From Domain Goal',
      modeArtifacts: 'From Researched Artifacts',
      modeDraft: 'Direct Authoring Draft',
      domainField: 'Target Domain Context (Optional)',
      noDomainOption: 'Standalone (No Domain Binding)',
      targetName: 'Skill Slug / Package Name',
      objective: 'Goal & Behavioral Contract',
      sourceArtifacts: 'Referenced Research Artifacts (Optional)',
      noArtifactsHint: 'No source artifacts selected — the Agent will design the Skill from your Domain problem and goal.',
      draftMarkdownLabel: 'SKILL.md Definition (YAML Frontmatter + Instructions)',
      draftSuccessMsg: 'Skill saved cleanly to /skills/ library and ready for runtime reuse.',
      authorHint: 'AI Synthesis runs a governed workflow with a Human Approval gate and static contract validation.',
    },
    archive: {
      allTypes: 'All Types',
      allStatuses: 'All Statuses',
      searchPlaceholder: 'Search artifacts...',
      empty: 'No artifacts match the active filters.',
      colName: 'Artifact',
      colType: 'Schema Type',
      colVersion: 'Version',
      colSource: 'Producer',
      colStatus: 'Lifecycle',
      colCreated: 'Created',
      drawerTabReadable: 'Structured Brief',
      drawerTabSchema: 'Schema Contract',
      drawerTabProvenance: 'Provenance & JSON',
      provenanceTitle: 'Lineage & Checksum',
      rawPayloadTitle: 'Raw JSON Payload',
      schemaTitle: 'Enforced Artifact Schema',
      schemaVersionLabel: 'Contract Version',
      schemaValidatedBadge: 'Runtime Schema Validated',
      schemaRequiredLabel: 'Required Fields',
      schemaPropertiesTitle: 'Schema Field Specification',
      notesTitle: 'Review Discussion & Notes',
      notesEmpty: 'No review notes recorded yet. Add architectural observations or follow-up points below.',
      noteAuthorPlaceholder: 'Reviewer name',
      notePlaceholder: 'Record review feedback, caveats, or reuse notes...',
      factsHeading: 'Verified Facts',
      inferencesHeading: 'Inferred Conclusions',
      uncertaintiesHeading: 'Uncertainties',
      capabilitiesHeading: 'Decomposed Capabilities',
      checksHeading: 'Validation Checks',
      recommendationsHeading: 'Recommendations',
    },
    governance: {
      searchWorkflows: 'Filter workflows...',
      searchCapabilities: 'Filter capabilities...',
      searchSkills: 'Filter skills...',
      searchTools: 'Filter tools...',
      workflowsDesc: 'Immutable versioned workflow definitions declaring node dependencies, input mappings, and failure policies.',
      workflowStagesTitle: 'Stage Pipeline',
      workflowEmpty: 'Select a workflow definition on the left to inspect its stage topology and contracts.',
      capabilitiesDesc: 'Stable semantic capability contracts decoupled from concrete Function, Tool, or Agent executors.',
      skillsDesc: 'Portable SKILL.md packages discovered on disk with SHA-256 verification and untrusted script isolation.',
      toolsDesc: 'Governed operational tools with explicit permission scopes, timeouts, idempotency, and live invocation counts.',
      allScopes: 'All Scopes',
      telemetryDesc: 'Real-time operational metrics, tool invocation counts, and persisted interaction telemetry.',
      executorsLabel: 'Executors',
      checksLabel: 'Quality Checks',
      nodesLabel: 'stages',
      runsLabel: 'runs',
      invocationsLabel: 'Invocations',
      scopeLabel: 'Scope',
      timeoutLabel: 'Timeout',
      idempotentLabel: 'Idempotent',
      dependenciesLabel: 'Dependencies',
      inputMappingLabel: 'Input Mapping',
      failurePolicyLabel: 'Failure Policy',
      skillModalTitle: 'Register Skill in /skills',
      skillIdField: 'Skill Slug',
      skillDomainField: 'Domain',
      skillToolsField: 'Allowed Tools (comma separated)',
      skillBodyField: 'SKILL.md Body',
      resourcesLabel: 'Package Resources',
      untrustedWarning: 'Contains scripts/ files — isolated from automatic execution.',
      metricTasks: 'Tasks Completed',
      metricSuccess: 'Completed',
      metricArtifacts: 'Artifacts',
      metricAvgStep: 'Avg Step Duration',
      metricToolCalls: 'Tool Invocations',
      metricTelemetry: 'Telemetry Events',
      metricAgentRuns: 'Agent Executions',
      metricAvgAgentLatency: 'Avg Agent Latency',
      metricSkillInjections: 'Skill Injections',
      recentEventsLabel: 'Recent Telemetry Stream',
      eventBreakdownLabel: 'Event Distribution',
      tabAgentExecutions: 'Agent Executions',
      tabToolLedger: 'Tool Call Ledger',
      tabSkillUsage: 'Skill Runtime Usage',
      tabUiTelemetry: 'Interaction Telemetry',
      searchAgentRuns: 'Filter by task, model, or capability...',
      searchToolCalls: 'Filter by tool ID, scope, or summary...',
      searchSkillUsage: 'Filter by skill ID or capability...',
      noAgentExecutions: 'No Agent runtime executions recorded yet.',
      noToolCalls: 'No Tool invocations recorded yet.',
      noSkillInvocations: 'No /skills package injections recorded yet.',
      systemInstructionLabel: 'System Instruction',
      promptInputLabel: 'Prompt Payload',
      outputSchemaLabel: 'Structured Output Contract',
      agentOutputLabel: 'Agent Output / Response',
      injectedSkillsLabel: 'Injected /skills Context',
      linkedToolsLabel: 'Tool Calls in Step',
      injectionCountLabel: 'Injections',
      lastUsedLabel: 'Last Used',
      recentSkillInjectionsLabel: 'Skill Injection Timeline',
    },
    palette: {
      triggerLabel: 'Quick jump...',
      placeholder: 'Search domains, skills, artifacts, or run an action...',
      noResults: 'No matching destinations or actions.',
      groupActions: 'Actions',
      groupNav: 'Navigation',
      groupDomains: 'Domains',
      groupSkills: 'Skills Under Study',
      groupArtifacts: 'Artifacts',
      hintNavigate: 'Navigate',
      hintSelect: 'Open',
      hintClose: 'Close',
    },
    ui: {
      backToDomains: 'All Domains',
      backToSkills: 'All Skills',
      backToTasks: 'Task Queue',
      viewGrid: 'Grid',
      viewList: 'List',
      viewTable: 'Table',
      livePreview: 'Live Preview',
      markdownEditor: 'Markdown Source',
      dagTitle: 'Execution Topology (DAG)',
      dagHint: 'Select any node to inspect its capability contract, input mapping, and failure policy.',
      schemaStripTitle: 'Schema Contracts',
      parallelBadge: 'Parallel',
      pendingApprovalBanner: 'pending human review',
      openReview: 'Review Now',
      stepLabel: 'Stage',
      allSchemas: 'All Schemas',
      newDomainCardHint: 'Group core problem scenarios and evaluate candidate Skills together.',
    },
    status: {
      COMPLETED: 'Completed',
      VALIDATED: 'Validated',
      PUBLISHED: 'Published',
      RUNNING: 'Running',
      QUEUED: 'Queued',
      PENDING: 'Pending',
      WAITING_APPROVAL: 'Needs Review',
      WAITING_INPUT: 'Input Needed',
      FAILED: 'Failed',
      SKIPPED: 'Skipped',
      CANCELLED: 'Cancelled',
      DRAFT: 'Draft',
      SUPERSEDED: 'Superseded',
    },
  },
  zh: {
    brand: 'Skill Intelligence',
    groups: {
      workspace: '核心工作区',
      engine: '系统引擎',
    },
    nav: {
      domains: '领域探索',
      subjects: '技能分析',
      archive: '成果与契约',
      create: '构建 Skill',
      tasks: '任务监控',
      workflows: '工作流',
      capabilities: '能力目录',
      skills: '技能库 (/skills)',
      tools: '工具库',
      telemetry: '可观察监控',
    },
    actions: {
      newTask: '发起分析',
      inspect: '查看',
      launchResearch: '完整深度分析',
      structureOnly: '结构检查',
      validatePackage: '静态校验',
      importSkill: '导入技能',
      newDomain: '新建领域',
      bindExistingSkill: '关联已有技能到该领域',
      createSkillForDomain: '针对该领域构建 Skill',
      analyzeSkill: '深度分析',
      approveAndContinue: '批准并继续',
      reject: '驳回',
      retry: '重试',
      skip: '跳过',
      cancelTask: '取消任务',
      publishForReuse: '发布为可复用资产',
      createFromArtifact: '以此成果构建 Skill',
      runValidation: '运行合规校验',
      startCreation: '生成 Skill 方案与包',
      saveToSkillLibrary: '直接写入 /skills 技能库',
      saveSnapshot: '保存快照',
      addNote: '提交探讨记录',
      cancel: '取消',
      close: '关闭',
      reloadDisk: '重载 /skills',
      registerSkill: '注册新技能',
      refreshMetrics: '刷新',
      launchTask: '发起任务',
      uploadNewVersion: '上传新版本',
      launchThisWorkflow: '以此流程发起任务',
    },
    utility: {
      workspaceName: '核心 Skill 实验室',
      language: '界面语言',
    },
    launcher: {
      title: '发起技能分析任务',
      subtitle: '选择分析流程与目标技能，由引擎产出经过 Schema 校验的结构化研究资产。',
      intentLabel: '选择分析意图',
      intentResearch: '完整深度研究',
      intentResearchDesc: '清点文件、分析结构安全边界、提取领域与能力 Schema、人工审阅并评估质量。',
      intentStructure: '仅静态结构分析',
      intentStructureDesc: '快速解析快照目录、Frontmatter 规范与脚本安全边界。',
      intentValidate: '静态契约合规校验',
      intentValidateDesc: '无需大模型调用，确定性检查规范分层与密钥隔离。',
      intentCreate: '构建自定义 Skill',
      intentCreateDesc: '前往独立的「构建 Skill」工作台，基于领域目标或已有成果生成 SKILL.md。',
      subjectField: '目标分析技能',
      executorField: '结构分析执行策略',
      launching: '正在提交...',
      openCreateHint: '将直接进入独立的「构建 Skill」工作台，支持按领域问题、已有研究成果或空白草稿创建。',
    },
    domains: {
      listTitle: '业务与技术领域',
      searchPlaceholder: '搜索领域名称或问题场景...',
      emptyList: '未找到匹配的领域。',
      selectPrompt: '请在左侧选择或新建一个领域，集中管理该领域下的候选技能、核心问题与研究资产。',
      problemsTitle: '领域核心问题场景',
      skillsTitle: '该领域关联的技能列表',
      noSkillsInDomain: '当前领域尚未关联技能。您可以从下方直接关联已有技能，或导入新技能到此领域。',
      artifactsTitle: '该领域已产出的研究成果',
      noArtifactsInDomain: '该领域下的技能尚未产出研究资产，可点击任意技能的「深度分析」生成。',
      bindSkillPlaceholder: '选择已有技能归入当前领域...',
      bindButton: '关联归属',
      modalTitle: '新建业务 / 技术领域',
      fieldName: '领域名称',
      fieldDesc: '领域范围与目标描述',
      fieldProblems: '待解决核心问题（每行一条）',
      fieldProblemsHint: '列出该领域内希望通过 Skill 解决或规范的具体问题。',
      creating: '创建中...',
      skillsCountLabel: '个技能',
      artifactsCountLabel: '份成果',
      openInAnalysis: '进入深度分析',
    },
    tasks: {
      queueTitle: '后台任务队列',
      filterAll: '全部',
      filterReview: '待审核',
      filterRunning: '进行中',
      filterCompleted: '已完成',
      filterFailed: '异常',
      emptyTitle: '当前筛选下暂无任务',
      emptyBody: '可从「领域探索」或「技能分析」挑选目标技能发起研究工作流。',
      selectPrompt: '请在左侧选择一项任务，查看工作流执行阶段与全链路追踪轨迹。',
      viewStages: '业务阶段',
      viewTrace: '执行轨迹',
      humanDecisionTitle: '等待人工审核',
      humanDecisionDesc: '请先审阅下方阶段产出的研究资产，确认无误后再授权继续执行。',
      reviewNotePlaceholder: '填写审核意见（可选）...',
      upstreamArtifacts: '已产出资产',
      stagesTitle: '业务阶段',
      outputsTitle: '关联产出成果',
      traceStepsTitle: '节点执行记录 (Step Runs)',
      traceWaterfallTitle: '全链路执行追踪瀑布流 (Step · Skill · Tool · Agent)',
      traceEventsTitle: '领域事件流 (Domain Events)',
      noEvents: '暂无事件记录。',
      spanSkillLoaded: 'Skill 注入',
      spanToolCall: '工具调用',
      spanAgentExec: 'Agent 运行',
      inspectTrace: '查看追踪详情',
      noTraceSpans: '该任务尚无底层运行时追踪记录。',
    },
    subjects: {
      listTitle: '待分析技能',
      searchPlaceholder: '搜索技能名称或描述...',
      filesLabel: '个文件',
      artifactsLabel: '份成果',
      tabOverview: '概览与产出资产',
      tabFiles: '文件清单',
      tabSource: '源码 (SKILL.md)',
      executorStrategy: '结构分析策略',
      domainLabel: '归属领域',
      unassignedDomain: '暂未归属领域（独立分析）',
      linkedArtifactsTitle: '该技能产出的结构化研究成果',
      noArtifactsYet: '该技能尚无研究资产，可点击右上角按钮立即发起深度分析或结构检查。',
      importModalTitle: '导入技能用于分析',
      fieldName: '技能名称',
      fieldVersion: '版本标签',
      fieldDescription: '简介说明',
      fieldMarkdown: 'SKILL.md 正文',
      importing: '正在导入...',
      noResults: '未找到匹配的技能。',
      versionLabel: '当前版本',
      checksumLabel: '校验和',
      sourceLabel: '来源',
      tagsLabel: '标签',
      selectVersionLabel: '切换版本快照',
      newVersionModalTitle: '上传新版本快照',
    },
    createSkill: {
      title: '构建自定义 Skill',
      subtitle: '独立入口：可围绕某个领域问题、引用已研究资产，或直接撰写干净规范的 SKILL.md 技能包。',
      modeDomain: '按领域问题构建',
      modeArtifacts: '基于研究成果合成',
      modeDraft: '直接编写并注册',
      domainField: '关联目标领域（可选）',
      noDomainOption: '独立构建（不绑定特定领域）',
      targetName: '目标 Skill 标识',
      objective: '构建目标与核心职责约束',
      sourceArtifacts: '参考已有研究成果（可选）',
      noArtifactsHint: '未勾选已有成果时，Agent 将直接依据领域问题与构建目标为您设计架构清晰的 SKILL.md。',
      draftMarkdownLabel: 'SKILL.md 完整内容（含 Frontmatter 与执行规范）',
      draftSuccessMsg: '已成功写入根目录 /skills/ 技能库，可立即在智能体运行时注入使用。',
      authorHint: '点击生成后将触发受控合成工作流，包含人工审阅门禁与静态契约校验。',
    },
    archive: {
      allTypes: '全部契约类型',
      allStatuses: '全部状态',
      searchPlaceholder: '搜索成果名称或摘要...',
      empty: '没有符合筛选条件的研究成果。',
      colName: '成果名称',
      colType: 'Schema 类型',
      colVersion: '版本',
      colSource: '产出能力 / 执行器',
      colStatus: '生命周期',
      colCreated: '创建时间',
      drawerTabReadable: '结构化简报',
      drawerTabSchema: 'Schema 契约',
      drawerTabProvenance: '溯源与 JSON',
      provenanceTitle: '血缘溯源与校验摘要',
      rawPayloadTitle: '原始结构化 JSON',
      schemaTitle: '强制数据契约 (Artifact Schema)',
      schemaVersionLabel: '契约版本',
      schemaValidatedBadge: '已通过运行时 Schema 校验',
      schemaRequiredLabel: '必填字段约束',
      schemaPropertiesTitle: '字段结构定义',
      notesTitle: '复盘与探讨记录',
      notesEmpty: '暂无探讨批注。研究完成后，您可以在此记录结构评审结论、待优化点或复用建议。',
      noteAuthorPlaceholder: '记录人（如 架构师）',
      notePlaceholder: '输入对该成果的复盘结论、疑问或后续构建思路...',
      factsHeading: '已核实事实',
      inferencesHeading: '推断结论',
      uncertaintiesHeading: '待确认不确定项',
      capabilitiesHeading: '拆解出的原子能力',
      checksHeading: '合规检查项',
      recommendationsHeading: '架构建议',
    },
    governance: {
      searchWorkflows: '搜索工作流...',
      searchCapabilities: '搜索语义能力...',
      searchSkills: '搜索技能包...',
      searchTools: '搜索工具...',
      workflowsDesc: '不可变版本化流程定义，显式声明节点依赖拓扑、输入映射与失败策略。',
      workflowStagesTitle: '编排阶段拓扑',
      workflowEmpty: '请在左侧选择工作流定义，查看其节点编排与输入输出契约。',
      capabilitiesDesc: '稳定表达“系统能完成什么”的语义契约，与具体 Function、Tool 或 Agent 执行器解耦。',
      skillsDesc: '直接从根目录 /skills/ 加载的规范技能包，校验 SHA-256 摘要并隔离不可信脚本。',
      toolsDesc: '受控运维与分析工具契约，显式约束权限范围、超时、幂等性并记录真实调用次数。',
      allScopes: '全部权限',
      telemetryDesc: '全链路任务执行指标、工具调用审计计数与交互埋点流水。',
      executorsLabel: '绑定执行器',
      checksLabel: '质量门禁',
      nodesLabel: '个阶段',
      runsLabel: '次运行',
      invocationsLabel: '调用次数',
      scopeLabel: '权限边界',
      timeoutLabel: '超时限制',
      idempotentLabel: '幂等',
      dependenciesLabel: '前置依赖',
      inputMappingLabel: '输入映射',
      failurePolicyLabel: '失败策略',
      skillModalTitle: '在 /skills 注册新技能包',
      skillIdField: 'Skill 目录标识',
      skillDomainField: '所属领域',
      skillToolsField: '允许的工具 ID（逗号分隔）',
      skillBodyField: 'SKILL.md 指令正文',
      resourcesLabel: '包内资源文件',
      untrustedWarning: '包含 scripts/ 脚本文件 — 已隔离并禁止自动执行。',
      metricTasks: '任务完成数',
      metricSuccess: '已完成',
      metricArtifacts: '产出成果',
      metricAvgStep: '平均阶段耗时',
      metricToolCalls: '工具调用审计',
      metricTelemetry: '交互埋点事件',
      metricAgentRuns: 'Agent 运行次数',
      metricAvgAgentLatency: 'Agent 平均耗时',
      metricSkillInjections: 'Skill 注入次数',
      recentEventsLabel: '近期埋点事件流水',
      eventBreakdownLabel: '事件分布统计',
      tabAgentExecutions: 'Agent 执行追踪',
      tabToolLedger: '工具调用审计',
      tabSkillUsage: 'Skill 运行时使用',
      tabUiTelemetry: '交互行为埋点',
      searchAgentRuns: '搜索任务、模型、能力或执行 ID...',
      searchToolCalls: '搜索工具标识、权限范围或摘要...',
      searchSkillUsage: '搜索 Skill 标识或关联能力...',
      noAgentExecutions: '暂无 Agent 运行追踪记录，发起研究或构建任务后将自动采集。',
      noToolCalls: '暂无工具调用追踪记录。',
      noSkillInvocations: '暂无 Skill 运行时注入记录。',
      systemInstructionLabel: 'System Instruction（系统指令）',
      promptInputLabel: 'Prompt 输入摘要',
      outputSchemaLabel: '结构化输出契约 (JSON Schema)',
      agentOutputLabel: 'Agent 输出结果',
      injectedSkillsLabel: '注入的 /skills 上下文',
      linkedToolsLabel: '同阶段工具调用',
      injectionCountLabel: '注入次数',
      lastUsedLabel: '最近触发',
      recentSkillInjectionsLabel: 'Skill 注入时间线',
    },
    palette: {
      triggerLabel: '快速跳转...',
      placeholder: '搜索领域、技能、成果或直接执行操作...',
      noResults: '没有匹配的跳转目标或操作。',
      groupActions: '快捷操作',
      groupNav: '页面导航',
      groupDomains: '业务与技术领域',
      groupSkills: '待分析技能',
      groupArtifacts: '研究资产',
      hintNavigate: '选择',
      hintSelect: '打开',
      hintClose: '关闭',
    },
    ui: {
      backToDomains: '全部领域',
      backToSkills: '全部技能',
      backToTasks: '返回队列',
      viewGrid: '网格',
      viewList: '列表',
      viewTable: '表格',
      livePreview: '实时预览',
      markdownEditor: 'Markdown 源码',
      dagTitle: '编排拓扑画布 (DAG)',
      dagHint: '点击任意节点，查看能力契约、输入映射、产出 Schema 与失败策略。',
      schemaStripTitle: '数据契约筛选',
      parallelBadge: '并行阶段',
      pendingApprovalBanner: '项任务等待人工审核',
      openReview: '立即审阅',
      stepLabel: '阶段',
      allSchemas: '全部契约',
      newDomainCardHint: '围绕真实业务或技术问题归类候选技能并沉淀成果。',
    },
    status: {
      COMPLETED: '已完成',
      VALIDATED: '已验证',
      PUBLISHED: '已发布',
      RUNNING: '执行中',
      QUEUED: '排队中',
      PENDING: '待执行',
      WAITING_APPROVAL: '待人工审核',
      WAITING_INPUT: '待补充输入',
      FAILED: '执行失败',
      SKIPPED: '已跳过',
      CANCELLED: '已取消',
      DRAFT: '草稿',
      SUPERSEDED: '已替代',
    },
  },
};
