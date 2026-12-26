import { SlideOverDrawer } from './SlideOverDrawer';
import { StatusLabel } from './StatusLabel';
import { useI18n } from '../i18n/LanguageContext';
import type { AgentExecutionDTO, ToolCallDTO } from '../types/contracts';
import { formatDurationMs, formatShortTime } from '../utils/formatters';

interface AgentExecutionDrawerProps {
  execution: AgentExecutionDTO | null;
  linkedToolCalls: ToolCallDTO[];
  onClose: () => void;
}

export function AgentExecutionDrawer({
  execution,
  linkedToolCalls,
  onClose,
}: AgentExecutionDrawerProps) {
  const { t } = useI18n();

  return (
    <SlideOverDrawer
      open={Boolean(execution)}
      onClose={onClose}
      eyebrow={
        execution
          ? `${execution.providerId} · ${execution.model}${
              execution.capabilityId ? ` · ${execution.capabilityId}` : ''
            }`
          : undefined
      }
      title={execution?.executionId ?? ''}
      subtitle={
        execution ? `task: ${execution.taskId} · step: ${execution.stepRunId}` : undefined
      }
    >
      {execution && (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 border border-slate-900/[0.07] rounded-md text-xs">
            <div>
              <dt className="text-slate-500">Status</dt>
              <dd className="mt-1">
                <StatusLabel status={execution.status} />
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Duration</dt>
              <dd className="font-mono tabular-nums text-slate-900 mt-1">
                {formatDurationMs(execution.durationMs)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Executor</dt>
              <dd className="font-mono text-slate-900 mt-1 truncate">
                {execution.executorId ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Started</dt>
              <dd className="font-mono tabular-nums text-slate-900 mt-1">
                {formatShortTime(execution.startedAt)}
              </dd>
            </div>
          </dl>

          {execution.errorMessage && (
            <div className="px-4 py-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
              {execution.errorMessage}
            </div>
          )}

          {/* Injected /skills Context */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              {t.governance.injectedSkillsLabel} ({execution.injectedSkills.length})
            </h3>
            {execution.injectedSkills.length === 0 ? (
              <p className="text-xs text-slate-500">—</p>
            ) : (
              <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.07] rounded-md">
                {execution.injectedSkills.map((sk) => (
                  <div
                    key={sk.skillId}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-mono"
                  >
                    <span className="font-medium text-slate-900">{sk.skillId}</span>
                    <span className="text-slate-500">
                      v{sk.version} · sha256:{sk.checksum}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Linked Tool Calls */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              {t.governance.linkedToolsLabel} ({linkedToolCalls.length})
            </h3>
            {linkedToolCalls.length === 0 ? (
              <p className="text-xs text-slate-500">—</p>
            ) : (
              <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.07] rounded-md">
                {linkedToolCalls.map((call) => (
                  <div key={call.callId} className="px-4 py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-semibold text-slate-900 truncate">
                          {call.toolId}
                        </span>
                        <span className="font-mono text-[11px] text-[#2563EB]">
                          {call.permissionScope}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusLabel status={call.status} />
                        <span className="font-mono tabular-nums text-slate-500">
                          {formatDurationMs(call.durationMs)}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      in: {call.inputSummary} → out: {call.outputSummary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* System Instruction */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              {t.governance.systemInstructionLabel}
            </h3>
            <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto whitespace-pre-wrap leading-relaxed">
              {execution.systemInstruction}
            </pre>
          </section>

          {/* Prompt Payload */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              {t.governance.promptInputLabel}
            </h3>
            <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-64">
              {execution.promptPreview}
            </pre>
          </section>

          {/* Agent Output */}
          {execution.outputPreview && (
            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                {t.governance.agentOutputLabel}
              </h3>
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-72">
                {execution.outputPreview}
              </pre>
            </section>
          )}

          {/* Output Schema */}
          {execution.outputSchema && (
            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                {t.governance.outputSchemaLabel}
              </h3>
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-700 text-xs font-mono rounded-md overflow-x-auto max-h-60">
                {JSON.stringify(execution.outputSchema, null, 2)}
              </pre>
            </section>
          )}
        </div>
      )}
    </SlideOverDrawer>
  );
}
