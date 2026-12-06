export interface ToolDef {
  name: string;
  category?: string;
  promptLine: string;
  parameters?: Record<string, unknown>;
  execute: (args: Record<string, unknown>, ctx?: unknown) => Promise<string> | string;
}

export interface GroveSettings {
  theme?: 'light' | 'dark' | 'auto' | string;
  accentColor?: string;
  [key: string]: unknown;
}

export function argString(args: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = args[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}
