interface ImportMeta { glob(pattern: string): Record<string, () => Promise<unknown>>; }
interface RequestInit { cacheTtl?: number | false; }
