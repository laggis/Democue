/** ASCII string up to a zero byte or n bytes. */
export declare function cstr(u8: Uint8Array, start: number, maxLen: number): string;
/** ASCII string in [a, b) up to the first zero byte. */
export declare function cstrRange(u8: Uint8Array, a: number, b: number): string;
/** ASCII in [a, b) without stopping at zero bytes. */
export declare function ascii(u8: Uint8Array, a: number, b: number): string;
/** Four characters as a little-endian uint32. */
export declare const fourCC: (s: string) => number;
/** IEEE 754 half -> number. */
export declare function half(x: number): number;
/** Copy of a Uint8Array's contents as a separate ArrayBuffer. */
export declare function toArrayBuffer(u8: Uint8Array): ArrayBuffer;
/** First n bytes of a file (for format detection). */
export declare function readHead(file: Blob | {
    arrayBuffer(): Promise<ArrayBuffer>;
}, n?: number): Promise<Uint8Array>;
/** Whether the first bytes match an ASCII signature. */
export declare function hasMagic(head: Uint8Array, magic: string, offset?: number): boolean;
export declare const u32le: (u8: Uint8Array, o: number) => number;
export declare const extOf: (name: string) => string;
export declare const normPath: (p: string) => string;
export declare const stripExt: (p: string) => string;
export declare const baseName: (p: string) => string;
export declare const decodeText: (data: Uint8Array | ArrayBuffer) => string;
