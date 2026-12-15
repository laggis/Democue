import { NodeSkeleton } from '@gmvjs/core/skeleton';
import type { NodeMotion } from '@gmvjs/core/types';
import type { KV } from './kv3';
export interface ModelSkeleton {
    skeleton: NodeSkeleton;
    names: string[];
}
/** The model's own skeleton (DATA m_modelSkeleton): bind pose from parent-space positions and rotations. */
export declare function modelSkeleton(data: Record<string, KV>): ModelSkeleton | null;
/** Bone names of an NM skeleton (vnmskel_c). */
export declare function nmSkeletonBones(u8: Uint8Array): string[];
export interface NmClip {
    skeleton: string;
    frames: number;
    duration: number;
    additive: boolean;
    motion: (bones: string[], map: Map<string, number>, name: string) => NodeMotion;
}
/** Parse a vnmclip_c; the motion is built against the clip skeleton's bone names and the model's name → bone index map. */
export declare function readNmClip(u8: Uint8Array): NmClip;
