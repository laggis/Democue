/** Decompress one LZ4 block from src[sp..ep) into dst starting at dp. Returns the new dp. */
export declare function lz4Block(src: Uint8Array, sp: number, ep: number, dst: Uint8Array, dp: number): number;
/** Decompress an LZ4 frame (signature 0x184D2204) of known size. */
export declare function lz4Frame(src: Uint8Array, outSize: number): Uint8Array;
