/** Decode one block into out (16 × RGB floats, row by row). */
export declare function decodeBC6HBlock(src: Uint8Array, off: number, out: Float32Array): void;
/** Decode BC6H UF16 (w×h) starting at off: linear RGB floats, 3 per pixel. */
export declare function decodeBC6H(src: Uint8Array, off: number, w: number, h: number): Float32Array;
/** BC6H to RGBA8 for display: Reinhard-free clamp with sRGB-ish gamma (exposure multiplies first). */
export declare function bc6hToRGBA8(rgb: Float32Array, exposure?: number): Uint8Array;
