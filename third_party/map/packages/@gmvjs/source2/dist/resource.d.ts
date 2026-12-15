import { type KV } from './kv3';
export interface ResBlock {
    type: string;
    offset: number;
    size: number;
}
export interface Resource {
    u8: Uint8Array;
    dv: DataView;
    version: number;
    blocks: ResBlock[];
    block(type: string): ResBlock | undefined;
    /** KV3 of a block (DATA by default); null if the block is not binary KV3. */
    kv(type?: string): KV | null;
    /** KV3 of a block by index (models may have several MDAT blocks). */
    kvAt(index: number): KV | null;
    /** External references (RERL): resource paths. */
    refs: string[];
}
export declare function readResource(data: ArrayBuffer | Uint8Array): Resource;
/** A KV3 object field helpers. */
export declare const kvObj: (v: KV | undefined) => Record<string, KV> | null;
export declare const kvArr: (v: KV | undefined) => KV[];
export declare const kvNum: (v: KV | undefined, d?: number) => number;
export declare const kvStr: (v: KV | undefined, d?: string) => string;
export declare const kvNums: (v: KV | undefined) => number[];
