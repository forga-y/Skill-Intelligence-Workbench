/**
 * Gemini Agent Provider Adapter using @google/genai Interactions API.
 * Strictly server-side; errors propagate cleanly without silent fallback mocks.
 */

import { GoogleGenAI } from '@google/genai';
import { randomUUID } from 'node:crypto';
import type {
  AgentProvider,
  AgentProviderCapabilities,
  AgentRequest,
  AgentResponse,
} from '../../contracts/agent-provider.ts';

export class GeminiAgentProvider implements AgentProvider {
  readonly providerId = 'gemini-interactions';
  readonly displayName = 'Gemini Interactions Runtime';
  readonly capabilities: AgentProviderCapabilities = {
    streaming: true,
    structuredJson: true,
    sessionResume: false,
    cancellation: true,
  };

  private readonly cancelledExecutions = new Set<string>();
  private readonly model = 'gemini-4-hydrogen';

  async execute(request: AgentRequest): Promise<AgentResponse> {
    const executionId = request.executionId || `exec_${randomUUID().slice(0, 12)}`;
    const startedAt = Date.now();

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return {
        executionId,
        providerId: this.providerId,
        model: this.model,
        status: 'FAILED',
        outputText: '',
        error:
          'GEMINI_API_KEY is not configured in environment secrets. Please configure a valid key or select a deterministic static executor.',
        usage: { durationMs: Date.now() - startedAt },
      };
    }

    if (this.cancelledExecutions.has(executionId)) {
      this.cancelledExecutions.delete(executionId);
      return {
        executionId,
        providerId: this.providerId,
        model: this.model,
        status: 'FAILED',
        outputText: '',
        error: 'Execution was cancelled before dispatch.',
        usage: { durationMs: Date.now() - startedAt },
      };
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const responseFormat = request.outputSchema
      ? {
          type: 'text' as const,
          mime_type: 'application/json' as const,
          schema: request.outputSchema,
        }
      : undefined;

    const maxAttempts = 3;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (this.cancelledExecutions.has(executionId)) {
        this.cancelledExecutions.delete(executionId);
        return {
          executionId,
          providerId: this.providerId,
          model: this.model,
          status: 'FAILED',
          outputText: '',
          error: 'Execution cancelled during retry cycle.',
          usage: { durationMs: Date.now() - startedAt },
        };
      }

      try {
        const interaction = await ai.interactions.create({
          model: this.model,
          input: request.prompt,
          system_instruction: request.systemInstruction,
          store: false,
          ...(responseFormat ? { response_format: responseFormat } : {}),
        });

        if (this.cancelledExecutions.has(executionId)) {
          this.cancelledExecutions.delete(executionId);
          return {
            executionId,
            providerId: this.providerId,
            model: this.model,
            status: 'FAILED',
            outputText: '',
            error: 'Execution cancelled before completion commit.',
            usage: { durationMs: Date.now() - startedAt },
          };
        }

        const outputText = interaction.output_text ?? '';
        const usageMeta = (interaction as unknown as {
          usage?: {
            total_input_tokens?: number;
            total_output_tokens?: number;
            input_tokens?: number;
            output_tokens?: number;
          };
        }).usage;
        const inputTokens =
          usageMeta?.total_input_tokens ?? usageMeta?.input_tokens ?? undefined;
        const outputTokens =
          usageMeta?.total_output_tokens ?? usageMeta?.output_tokens ?? undefined;

        let structuredOutput: Record<string, unknown> | undefined;

        if (request.outputSchema && outputText.trim()) {
          try {
            structuredOutput = JSON.parse(outputText.trim()) as Record<string, unknown>;
          } catch {
            return {
              executionId,
              providerId: this.providerId,
              model: this.model,
              status: 'FAILED',
              outputText,
              error: 'Agent response did not conform to structured JSON output contract.',
              usage: {
                durationMs: Date.now() - startedAt,
                inputTokens,
                outputTokens,
              },
            };
          }
        }

        return {
          executionId,
          providerId: this.providerId,
          model: this.model,
          status: 'COMPLETED',
          outputText,
          structuredOutput,
          usage: {
            durationMs: Date.now() - startedAt,
            inputTokens,
            outputTokens,
          },
        };
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts && isTransientGeminiError(err)) {
          const delayMs = 350 * Math.pow(2, attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        break;
      }
    }

    const message = lastError instanceof Error ? lastError.message : 'Unknown Gemini API error';
    return {
      executionId,
      providerId: this.providerId,
      model: this.model,
      status: 'FAILED',
      outputText: '',
      error: message,
      usage: { durationMs: Date.now() - startedAt },
    };
  }

  async cancel(executionId: string): Promise<void> {
    this.cancelledExecutions.add(executionId);
  }
}

function isTransientGeminiError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { status?: number; code?: string; message?: string };
  if (typeof record.status === 'number') {
    return record.status === 429 || record.status >= 500;
  }
  const msg = String(record.message ?? '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('temporarily unavailable')
  );
}
