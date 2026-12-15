/**
 * Decompress LZO1X from src starting at sp into dst (size known in advance).
 * @returns position in src right after the data (after the end marker).
 */
export declare function lzo1xDecompress(src: Uint8Array, sp: number, dst: Uint8Array): number;
