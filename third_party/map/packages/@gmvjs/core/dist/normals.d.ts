import type { DecodedImage, Mesh } from './types';
/** Normal packing in a texture: xyz in RGB; only XY in RG (BC5/ATI2); X in alpha and Y in green (DXT5nm, "swizzled"). */
export type NormalPacking = 'rgb' | 'rg' | 'ag';
/** Candidate normal map names (without extension, same path) for a diffuse texture. */
export declare function normalCandidates(diffuse: string): string[];
/**
 * Whether an image looks like a normal map and how it is packed. Sampled on a pixel grid:
 * RGB: blue is high on average; RG: blue is nearly constant and low (BC5); AG: red is constant, alpha varies (DXT5nm).
 */
export declare function analyzeNormalMap(img: DecodedImage): {
    normal: boolean;
    packing: NormalPacking;
};
/** Tangents from UVs (accumulated per triangle), xyz + bitangent sign in w. */
export declare function computeTangents(m: Pick<Mesh, 'pos' | 'nor' | 'uv' | 'indices' | 'vertexCount'>): Float32Array;
