/**
 * Infrastructure EventBus (Observer Pattern) with durable EventRepository append.
 */

import { randomUUID } from 'node:crypto';
import type { EventRepository } from '../../contracts/repositories.ts';
import type { EventPublisher } from '../../contracts/workflow-runner.ts';
import type { DomainEvent } from '../../domain/events.ts';

export class InProcessEventBus implements EventPublisher {
  private readonly listeners = new Set<(event: DomainEvent) => void>();

  constructor(private readonly eventRepository: EventRepository) {}

  publish(input: Omit<DomainEvent, 'eventId' | 'occurredAt' | 'schemaVersion'>): DomainEvent {
    const event: DomainEvent = {
      ...input,
      eventId: `evt_${randomUUID().slice(0, 12)}`,
      occurredAt: new Date().toISOString(),
      schemaVersion: '1.0',
    };
    this.eventRepository.append(event);
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Isolate subscriber errors from orchestration execution
      }
    }
    return event;
  }

  subscribe(listener: (event: DomainEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
