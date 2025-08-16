// FILE: src/types.ts
export interface ImageRef {
  namespace: string;
  name: string;
}

export interface ImageTagRef extends ImageRef {
  tag: string;
}

export type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export interface Vulnerability {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
  package?: string;
  version?: string;
  fixedIn?: string[];
  url?: string;
  description?: string;
}

export interface LayerInfo {
  digest: string;
  size: number;
  mediaType?: string;
  command?: string | null;
}
