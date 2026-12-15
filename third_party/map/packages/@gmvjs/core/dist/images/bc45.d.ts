/** BC4 → grey, BC5 (two) → normal: R, G from the blocks, B = Z. */
export declare function decodeBC45(u8: Uint8Array, off: number, w: number, h: number, two: boolean): Uint8Array;
