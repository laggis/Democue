import type { LoadContext } from '@gmvjs/core/plugin';
import type { Mesh, Model, Motion, VFile } from '@gmvjs/core/types';
/**
 * MDL v2531, Troika's early Source (VTMB): a 128-byte model name (the header is shifted by +88 from v44),
 * vertices live in the MDL itself (44 bytes: weights 12, position, normal, UV), there is no VVD; indices are a regular .dx80.vtx.
 */
export declare function loadVtmb(mdl: ArrayBuffer, vtxBuf: ArrayBuffer, skin?: number): Model;
export declare function loadSource(mdl: ArrayBuffer, vvdBuf: ArrayBuffer, vtxBuf: ArrayBuffer): Model;
export declare function loadSourceMdl(main: VFile, ctx: LoadContext): Promise<Model>;
/** Model by path in archives (map props): VTMB v2531 + .dx80.vtx or Source v44–49 + .vvd + .vtx. */
export declare function loadMdlByPath(path: string, read: (p: string) => Promise<Uint8Array | null>, skin?: number, anims?: boolean): Promise<Model | null>;
/** Shared VTMB animations from include models (recursively): the list right away, frame data on selection. */
export declare function vtmbIncludeMotions(model: Model, buf: ArrayBuffer, read: (p: string) => Promise<Uint8Array | null>): Promise<void>;
/** Animation for a character pose on a map: set by the entity, otherwise "idle" (own ones before shared ones). */
export declare function pickIdle(motions: readonly Motion[], wanted?: string): Motion | null;
/** Bake a pose (frame t of an animation) into skinned mesh vertices, for static characters on maps. */
export declare function bakePose(model: Model, motion: Motion | null, t?: number): Promise<Mesh[]>;
