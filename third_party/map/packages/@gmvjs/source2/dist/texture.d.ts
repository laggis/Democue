import type { DecodedImage } from '@gmvjs/core/types';
export interface VtexInfo {
    width: number;
    height: number;
    depth: number;
    format: number;
    mips: number;
    flags: number;
}
/** Max texture side used by the viewer: larger mips are skipped (memory for whole maps). */
export declare const VTEX_MAX_SIDE = 1024;
export interface Mip {
    info: VtexInfo;
    w: number;
    h: number;
    src: Uint8Array;
    so: number;
}
/** The biggest mip not larger than maxSide (first face / slice), decompressed. */
export declare function vtexMip(data: ArrayBuffer | Uint8Array, maxSide: number): Mip;
/** HDR texture (BC6H) as linear RGB floats, 3 per pixel; null for other formats. */
export declare function decodeVtexHDR(data: ArrayBuffer | Uint8Array, maxSide?: number): {
    width: number;
    height: number;
    rgb: Float32Array;
} | null;
/** Decode a vtex_c (first face / slice) into RGBA, at the biggest mip not larger than maxSide. */
export declare function decodeVtex(data: ArrayBuffer | Uint8Array, maxSide?: number): DecodedImage & {
    info: VtexInfo;
};
