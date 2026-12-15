import type { Mesh } from '@gmvjs/core/types';
import { type Resource } from './resource';
import type { KV } from './kv3';
interface Field {
    name: string;
    index: number;
    format: number;
    offset: number;
    semantic: string;
}
interface Buffer {
    count: number;
    stride: number;
    fields: Field[];
    data: Uint8Array;
}
/** Binary VBIB / MBUF block (older compiled meshes): vertex and index buffer descriptions with their data. */
export declare function readBinaryVbib(res: Resource, index: number): {
    vbs: Buffer[];
    ibs: Buffer[];
} | null;
export interface DrawMesh extends Mesh {
    tint?: number[];
}
/**
 * A render mesh (MDAT/DATA of a vmesh, CRenderMesh) plus its buffer description (CTRL entry or VBIB) → draw calls as meshes.
 * The array is indexed by draw call (aggregates refer to draw calls by number); skipped calls are holes.
 */
export declare function meshesFromRender(res: Resource, data: Record<string, KV>, vbib: Record<string, KV> | {
    vbs: Buffer[];
    ibs: Buffer[];
}, label: string, remap?: ArrayLike<number>): Array<DrawMesh | undefined>;
/** Draw calls of one embedded mesh (CTRL entry `index`), indexed by draw call; null when the model has none. */
export declare function embeddedDraws(res: Resource, index?: number, label?: string): Array<DrawMesh | undefined> | null;
/** Meshes of a compiled model (vmdl_c): embedded meshes (CTRL + MDAT) of the highest LOD, or referenced vmesh_c files. */
export declare function modelMeshes(res: Resource, label: string, readPath: (p: string) => Promise<Uint8Array | null>): Promise<DrawMesh[]>;
export {};
