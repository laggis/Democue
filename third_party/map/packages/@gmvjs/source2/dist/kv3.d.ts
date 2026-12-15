/** KV3 value: objects are plain objects, packed numeric arrays are typed arrays, blobs are Uint8Array. */
export type KV = null | boolean | number | string | Uint8Array | Float32Array | Int32Array | Uint32Array | Int16Array | Uint16Array | Float64Array | KV[] | KVObject;
export interface KVObject {
    [key: string]: KV;
}
/** Is this the start of a binary KV3 block. */
export declare function isKV3(u8: Uint8Array, o?: number): boolean;
/** Parse a binary KV3 block (DATA, MDAT, PHYS…): u8[o..end). */
export declare function readKV3(u8: Uint8Array, o?: number, end?: number): KV;
