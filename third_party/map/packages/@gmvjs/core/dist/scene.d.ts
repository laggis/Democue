import type { Model } from './types';
export interface SceneNode {
    id: string;
    name: string;
    /** group: a folder; mesh: a model mesh; instance: a scene object instance. */
    kind: 'group' | 'mesh' | 'instance';
    mesh?: number;
    instance?: number;
    /** Right-hand label (triangle count, instance model). */
    note?: string;
    children?: SceneNode[];
}
/**
 * Layer tree: for a scene with instances, "Geometry" (meshes without instances) and "Objects" by group (class);
 * for a regular model, the meshes.
 */
export declare function sceneTree(model: Model): SceneNode[];
/** All leaf nodes under a node (meshes and instances). */
export declare function sceneLeaves(n: SceneNode): SceneNode[];
/**
 * Rewrite an instance's vertices and indices in the merged meshes from its pose (after rotation).
 * Returns the changed vertex ranges; they must be re-uploaded to the renderer.
 */
export declare function applyPlacement(model: Model, index: number): Array<{
    mesh: number;
    vStart: number;
    vCount: number;
    iStart: number;
    iCount: number;
}>;
/** Rotate an instance about the model's vertical axis (Y) through its origin: R' = R·Ry(angle). */
export declare function rotatePlacement(model: Model, index: number, angle: number): ReturnType<typeof applyPlacement>;
/** Move an instance by (dx, dy, dz) in model coordinates. */
export declare function translatePlacement(model: Model, index: number, d: ArrayLike<number>): ReturnType<typeof applyPlacement>;
/** Mesh indices without hidden instances (for export and picking). */
export declare function visibleIndices(model: Model, mesh: number): Uint32Array;
/** Instance a triangle belongs to (by the triangle's first index), or −1. */
export declare function instanceAt(model: Model, mesh: number, index: number): number;
export interface RayHit {
    mesh: number; /** Index of the triangle's first index. */
    index: number;
    t: number;
}
/**
 * Nearest triangle along a ray (in model coordinates, without the skeletal pose).
 * skip: meshes that do not take part (hidden); clipY: a cut from above (by height in model coordinates, if set).
 */
export declare function pickRay(model: Model, origin: ArrayLike<number>, dir: ArrayLike<number>, opts?: {
    skip?: (mesh: number) => boolean;
    indices?: (mesh: number) => ArrayLike<number>;
    clip?: (x: number, y: number, z: number) => boolean;
}): RayHit | null;
