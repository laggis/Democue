import type { DecodedImage, SurfaceInfo } from './types';
/** Packed maps derived from the diffuse name (if the material does not name them): ORM/RMA/MRA and separate _roughness/_metallic/_ao. */
export declare function surfaceCandidates(diffuse: string): SurfaceInfo[];
/** All surface map references (unique paths). */
export declare function surfaceMaps(s: SurfaceInfo): string[];
/**
 * Combine maps into one RGBA (AO, roughness, metalness, specular). images: decoded maps by path.
 * The size is the largest map's; smaller ones are scaled with nearest neighbour. With no maps at all, 1×1 from the multipliers.
 */
export declare function composeSurface(s: SurfaceInfo, images: Map<string, DecodedImage>): DecodedImage;
