import type { DecodedImage } from '../types';
export declare function encodeDdsRgba(img: {
    width: number;
    height: number;
    rgba: Uint8Array;
}, mips?: boolean): Uint8Array;
/** Whether the image has semi-transparent pixels. */
export declare function hasAlpha(img: DecodedImage): boolean;
