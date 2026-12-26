/**
 * Core Agent Provider Contract (Adapter + Factory + Registry Pattern).
 * Decouples business logic and orchestration from Gemini, Pi, OpenCode, etc.
 */

export interface AgentProviderCapabilities {
  streaming: boolean;
  structuredJson: boolean;
  sessionResume: boolean;
  cancellation: boolean;
}

export interface AgentRequest {
  requestId: string;
  executionId?: string;
  sessionRef?: string;
  systemInstruction: string;
  prompt: string;
  outputSchema?: Record<string, unknown>;
  context?: Record<string, unknown>;
  skillRefs?: string[];
  timeoutMs?: number;
}

export interface AgentResponse {
  executionId: string;
  providerId: string;
  model: string;
  sessionRef?: string;
  status: 'COMPLETED' | 'FAILED';
  outputText: string;
  structuredOutput?: Record<string, unknown>;
  usage?: {
    durationMs: number;
    inputTokens?: number;
    outputTokens?: number;
  };
  error?: string;
}

export interface AgentProvider {
  readonly providerId: string;
  readonly displayName: string;
  readonly capabilities: AgentProviderCapabilities;
  execute(request: AgentRequest): Promise<AgentResponse>;
  cancel(executionId: string): Promise<void>;
}
