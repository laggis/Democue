import type { Lightmap, Mesh } from '@gmvjs/core/types';
export interface Sun {
    dir: [number, number, number];
    color: [number, number, number];
    shadowChannel: number;
}
/** Sun from light_environment key/values: angles (pitch, yaw), color (sRGB 0..255), brightness. */
export declare function sunOf(angles: number[], color: number[], brightness: number, shadowChannel: number): Sun;
/**
 * Bake into meshes' uv2 (raw map lightmap coordinates, or missing / negative for unlit parts): returns the lightmap;
 * uv2 are rewritten to its normalized coordinates (lightmap rows plus the palette rows below).
 */
export declare function bakeLightmap(meshes: Mesh[], uvScale: [number, number], irradiance: Uint8Array, shadows: Uint8Array | null, sun: Sun | null): Lightmap | null;
/** Lightmap coordinates of the texel that leaves a surface unchanged (sky). */
export declare const unlitUV: (lm: Lightmap) => [number, number];
