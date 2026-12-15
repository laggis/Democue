import type { DecodedImage } from '../types';
/** 1 — DXT1, 3 — DXT3, 5 — DXT5. */
export type DxtKind = 1 | 3 | 5;
export declare function decodeDDS(buf: ArrayBuffer): DecodedImage;
/** Decode DXT1/3/5 blocks to RGBA. */
export declare function decodeDXT(dv: DataView, off: number, w: number, h: number, kind: DxtKind): Uint8Array;
