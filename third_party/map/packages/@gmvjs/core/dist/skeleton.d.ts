import type { Motion, SkeletonRuntime } from './types';
export interface SkeletonNode {
    name: string;
    parent: number;
    /** Local matrix (column-major). */
    local: ArrayLike<number>;
    /** Inverse bind matrix of the bone (offset); null means the node is not a bone, skin = world. */
    offset: ArrayLike<number> | null;
    /** Helper node (mesh, bind offset): not drawn as a skeleton line. */
    helper?: boolean;
}
export declare class NodeSkeleton implements SkeletonRuntime {
    readonly n: number;
    readonly nodes: SkeletonNode[];
    readonly parent: number[];
    readonly world: Float32Array;
    readonly skin: Float32Array;
    readonly worldV: Float32Array[];
    readonly skinV: Float32Array[];
    private readonly rest;
    private readonly w64;
    private readonly tmp;
    private readonly tmp2;
    constructor(nodes: SkeletonNode[]);
    pose(motion: Motion | null, time: number, loop: boolean): void;
}
