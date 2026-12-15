/**
 * Decompress one LZX stream (as written by XMemCompress, window 2^windowBits)
 * from src[sp..ep) into a new buffer of outSize bytes.
 */
export declare function lzxDecompress(src: Uint8Array, sp: number, ep: number, outSize: number, windowBits?: number, want?: number): Uint8Array;
/**
 * XMemCompress output: LZX frames each prefixed by a big-endian u16 compressed size
 * (or 0xFF, u16 uncompressed, u16 compressed). The frames form one continuous stream.
 */
export declare function xmemDecompress(src: Uint8Array, sp: number, ep: number, outSize: number, windowBits?: number, want?: number): Uint8Array;
