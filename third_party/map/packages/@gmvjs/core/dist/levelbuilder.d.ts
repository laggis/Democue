import type { InstancedScene, Mesh } from './types';
/** Diamond marker (lights, particles): 6 vertices, 8 faces. */
export declare function markerMesh(name: string, size: number, color: number[]): Mesh;
interface Group {
    index: number;
    key: string;
    name: string;
    proto: Mesh;
    hidden: boolean;
    nV: number;
    nI: number;
    items: Array<{
        p: Mesh;
        M: ArrayLike<number>;
        flip: boolean;
    }>;
}
/** Scene builder: instances are merged into shared meshes by material; arrays are allocated once at the end. */
export declare class LevelBuilder {
    readonly groups: Map<string, Group>;
    readonly scene: InstancedScene;
    private readonly protoParts;
    tris: number;
    /** Lightmap coordinates for instance parts without uv2, in meshes where other parts have them. */
    missingUV2: [number, number];
    private group;
    /** Prototype: model parts; kind is the group key prefix (grass separate from static geometry so it can be hidden). */
    proto(name: string, parts: Mesh[], kind: string, label: (p: Mesh) => string, hidden?: boolean): number;
    private groupsByIndex;
    place(pi: number, parts: Mesh[], M: ArrayLike<number>, name: string, layer: string): void;
    build(): Mesh[];
}
export {};
