import type { Bounds, Mesh, SkeletonRuntime } from './types';
/** Smoothed normals from triangles (area-weighted). */
export declare function computeNormals(pos: ArrayLike<number>, idx: ArrayLike<number>): Float32Array;
export declare function accumulateNormals(pos: ArrayLike<number>, idx: ArrayLike<number>, nor: Float32Array): void;
export declare function normalize3(a: Float32Array): void;
/** Index buffer of the smallest sufficient width. */
export declare function makeIndices(vertexCount: number, list: ArrayLike<number>): Uint16Array | Uint32Array;
export declare function emptyBounds(): Bounds;
/** Bounds from raw vertex positions. */
export declare function boundsOf(meshes: ReadonlyArray<{
    pos: ArrayLike<number>;
}>): Bounds;
export declare function extendBounds(b: Bounds, pos: ArrayLike<number>): void;
/** Model bounds in the bind pose: skeleton skin matrices are applied to the vertices. */
export declare function skinnedBounds(sk: SkeletonRuntime, meshes: readonly Mesh[]): Bounds;
/** Triangles from a strip, alternating winding and skipping degenerate ones. */
export declare function stripToTris(idx: ArrayLike<number>): number[];
export declare const sumTris: (meshes: readonly Mesh[]) => number;
export declare const sumVerts: (meshes: readonly Mesh[]) => number;
