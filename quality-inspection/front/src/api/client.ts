import type {
  DemoCaseResponse,
  ModelsResponse,
  OrchestrationRequest,
  OrchestrationResponse,
  PCBDetectionResponse,
  UploadedOrchestrationRequest,
} from '../types/api';

const BASE = '/api';

export interface PCBDetectorStatus {
  detector: string;
  mode: 'yolo' | 'dspcbsd' | 'none';
  ready: boolean;
  ultralytics_installed: boolean;
  weights_found: boolean;
  weights_path: string;
  required_classes: string[];
  yolo_ready?: boolean;
  dspcbsd_ready?: boolean;
  dspcbsd?: { available: boolean; classes: string[]; weights_path: string; ultralytics_installed: boolean };
  backend?: 'yolo' | 'dspcbsd' | 'none';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text();
    let message = body;
    try {
      const parsed = JSON.parse(body) as { detail?: unknown };
      if (typeof parsed.detail === 'string') message = parsed.detail;
    } catch { /* Keep the original response when it is not JSON. */ }
    throw new Error(message || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  health: () => request<{ status: string }>('/health'),

  models: () => request<ModelsResponse>('/models'),

  demoCase: () => request<DemoCaseResponse>('/demo-case'),

  orchestrate: (req: OrchestrationRequest, runId?: string) =>
    request<OrchestrationResponse>('/orchestrate', {
      method: 'POST',
      headers: runId ? { 'Content-Type': 'application/json', 'X-Run-ID': runId } : undefined,
      body: JSON.stringify(req),
    }),

  orchestrateUploaded: (req: UploadedOrchestrationRequest, runId?: string) =>
    request<OrchestrationResponse>('/orchestrate/uploaded', {
      method: 'POST',
      headers: runId ? { 'Content-Type': 'application/json', 'X-Run-ID': runId } : undefined,
      body: JSON.stringify(req),
    }),

  orchestrationProgress: (runId: string) =>
    request<{ stage: string }>(`/orchestrate/progress/${encodeURIComponent(runId)}`),

  detectPhotoDefects: (image: { mime_type: string; base64_data: string }, engine: 'auto' | 'trained' | 'dspcbsd' = 'auto', signal?: AbortSignal) =>
    request<PCBDetectionResponse>('/analysis/detect-defects', {
      method: 'POST', body: JSON.stringify({ image, engine }), signal,
    }),

  pcbDetectorStatus: async (): Promise<PCBDetectorStatus> => {
    try {
      const current = await request<PCBDetectorStatus>('/analysis/detector-status');
      return current;
    } catch {
      throw new Error('Inspection API is outdated or offline. Restart the PCB Forge inspection backend.');
    }
  },

  orchestrateDemo: (model?: string) =>
    request<OrchestrationResponse>('/orchestrate/demo', {
      method: 'POST',
      body: JSON.stringify({ model, include_raw_agent_payloads: true }),
    }),


};

