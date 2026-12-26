import { apiClient } from './apiClient';

export function trackEvent(
  eventName: string,
  category: 'navigation' | 'workflow' | 'governance' | 'artifact',
  properties?: Record<string, unknown>,
): void {
  void apiClient.trackTelemetry({ eventName, category, properties }).catch(() => {
    // Telemetry should never block user workflows
  });
}
