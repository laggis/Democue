export type Mat4 = Float64Array | Float32Array;
export declare function identity(): Float64Array;
/** a·b (column-major), result in a new array. */
export declare function mulCol(a: ArrayLike<number>, b: ArrayLike<number>): Float64Array;
export declare function mulColInto(a: ArrayLike<number>, b: ArrayLike<number>, o: Mat4): void;
/** Inverse of a rigid matrix (rotation + translation), column-major. */
export declare function rigidInv(M: ArrayLike<number>): Float64Array;
/** Row-major -> column-major. */
export declare function transpose(a: ArrayLike<number>): Float64Array;
/** Matrix from a quaternion [w,x,y,z], translation and scale (column-major). */
export declare function quatMat(q: ArrayLike<number>, t: ArrayLike<number>, s?: ArrayLike<number>): Float64Array;
export declare function compose(t: ArrayLike<number>, q: ArrayLike<number>, s: ArrayLike<number>, o: Mat4): void;
export interface TRS {
    t: number[];
    q: number[];
    s: number[];
}
/** Decompose a matrix into translation, rotation and scale (handling reflection). */
export declare function matToTRS(M: ArrayLike<number>): TRS;
/** Key segment that time t falls into: [i, j, fraction]. */
export declare function keySegment(keys: ReadonlyArray<readonly [number, unknown]>, t: number): [number, number, number];
export declare function sampleVec(keys: ReadonlyArray<readonly [number, ArrayLike<number>]>, t: number): number[];
/** Normalized linear interpolation of quaternions along the shortest arc. */
export declare function sampleQuat(keys: ReadonlyArray<readonly [number, ArrayLike<number>]>, t: number): number[];
