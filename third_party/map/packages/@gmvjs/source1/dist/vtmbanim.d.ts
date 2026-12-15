import type { SkeletonNode } from '@gmvjs/core/skeleton';
import type { NodeMotion } from '@gmvjs/core/types';
export interface VBone {
    name: string;
    parent: number;
    pos: number[];
    q: number[];
    ps: number[];
    rs: number[];
    poseToBone: number[];
    flags: number;
}
export declare function vtmbBones(buf: ArrayBuffer): VBone[];
/** Skeleton nodes: local rest pose and inverse bind matrix from poseToBone (3×4 by rows). */
export declare function vtmbNodes(bones: VBone[]): SkeletonNode[];
/** Root motion: the end frame of a segment and the accumulated offset to it (in the animation frame, before the root rotation). */
export interface VMove {
    end: number;
    pos: number[];
}
/** flags: 0x1 = loop, 0x10 = delta (quaternions and offsets are added to the base pose). */
export interface VAnimDesc {
    name: string;
    fps: number;
    frames: number;
    data: number;
    moves: VMove[];
    flags: number;
    index: number;
}
export declare function vtmbAnimList(buf: ArrayBuffer): VAnimDesc[];
/**
 * Animation from file buf (its bones src) onto a skeleton with names target.
 * v2531 specifics: the root rotation lacks the −90° about Z (we add it); bones with flag 0x2 (Bip01 Spine1) are animated
 * in root space rather than parent space, so they are converted to local through the rotations of intermediate bones of the same frame.
 */
export declare function decodeVtmbAnim(buf: ArrayBuffer, d: VAnimDesc, src: VBone[], target: Map<string, number>): NodeMotion;
/**
 * A layer over the base (base frames loop): `fill` = a partial animation (…_layer: an arm, the upper body) over the stance,
 * `add` = a delta (…_delta: recoil, weapon sway) added to the base. rest is the target skeleton's rest pose.
 */
export declare function vtmbCompose(base: NodeMotion, top: NodeMotion, mode: 'fill' | 'add', rest: Array<{
    t: number[];
    q: number[];
}>): NodeMotion;
/** Include model paths (shared animations): count @404, a table @408 of 116-byte entries, the name is an offset from the entry. */
export declare function vtmbIncludes(buf: ArrayBuffer): string[];
/**
 * Sequences (764 bytes): name @0, activity @4, flags @8, animation grid @56 (anim[i·8 + j], i along the first
 * parameter), grid size @572/@576, pose parameter numbers @580/@584, their edge values @588/@592 and @596/@600.
 * Pose parameters are at @384/@388, 20 bytes each: name, flags, start, end, loop. Example: walk = 9 animations over move_yaw −180…180.
 */
export interface VSeq {
    name: string;
    cols: number;
    rows: number;
    anims: number[];
    params: Array<{
        name: string;
        start: number;
        end: number;
    }>;
}
export declare function vtmbSeqList(buf: ArrayBuffer): VSeq[];
