import type { BlobFile, VFile } from './types';
export declare function hexDump(u8: Uint8Array, width?: number): string;
export interface DiagnosticsInput {
    file: VFile | BlobFile;
    format?: string;
    preset?: string;
    error: string;
    appVersion?: string;
}
export declare function buildDiagnostics(d: DiagnosticsInput, headBytes?: number): Promise<string>;
