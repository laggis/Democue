export declare function isTth(u8: Uint8Array): boolean;
/** Build a regular VTF from .tth (+ .ttz, if present). */
export declare function tthToVtf(tth: Uint8Array, ttz: Uint8Array | null): Promise<ArrayBuffer>;
