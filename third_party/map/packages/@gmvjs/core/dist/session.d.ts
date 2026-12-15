import { type NormalPacking } from './normals';
import type { AfterLoadContext, FormatPlugin, GamePreset } from './plugin';
import type { Registry } from './registry';
import { TextureLibrary, type TextureSource } from './textures';
import { type Archive, type ArchiveEntry, type BlobFile, type DecodedImage, type Model, type Motion, type VFile } from './types';
export interface SessionEvents {
    status: {
        text: string;
        error: boolean;
    };
    preset: GamePreset;
    /** keepView: the same model with other Model.options, do not reset the camera. */
    model: {
        model: Model;
        main: VFile;
        format: FormatPlugin;
        keepView?: boolean;
    };
    motions: Motion[];
    archives: Archive[];
    /** The set of available textures changed: textures should be applied again. */
    textures: void;
    /** Long operation: text and, if known, how much of how much is done; null means finished. */
    progress: {
        text: string;
        done?: number;
        total?: number;
    } | null;
}
type Listener<T> = (payload: T) => void;
export interface TextureResult {
    meshIndex: number;
    image: DecodedImage | null;
    /** Label for the mesh list: "512×512", "no file", "error: …". */
    label: string;
    ok: boolean;
    /** Path of the found file (to look for a normal map next to it). */
    source?: string;
}
export interface SurfaceResult {
    meshIndex: number;
    /** Combined map: R = AO, G = roughness, B = metalness, A = specular. */
    image: DecodedImage | null;
    label: string;
    ok: boolean;
}
export interface NormalResult {
    meshIndex: number;
    image: DecodedImage | null;
    packing: NormalPacking;
    label: string;
    ok: boolean;
}
export interface ArchiveItem {
    archive: Archive;
    entry: ArchiveEntry;
}
export declare class ViewerSession {
    readonly registry: Registry;
    readonly archives: Archive[];
    /** Archive companion files selected earlier (XR_3DA.exe = SoC archive key, .dir for IMG): passed to archives when they are opened. */
    readonly companions: BlobFile[];
    readonly textures: TextureLibrary;
    preset: GamePreset;
    model: Model | null;
    format: FormatPlugin | null;
    main: VFile | null;
    readonly motions: Motion[];
    /** Last failed load (for the "Copy diagnostics" button). */
    lastFailure: {
        file: VFile;
        format: string;
        error: string;
    } | null;
    private readonly overrides;
    /** Engine maps (resolveMaps) by mesh texture name. */
    private readonly mapsCache;
    private engineMaps;
    private readonly listeners;
    constructor(registry: Registry, presetId?: string | null);
    on<K extends keyof SessionEvents>(type: K, fn: Listener<SessionEvents[K]>): () => void;
    private emit;
    private status;
    /** Report progress of a long operation (for the progress bar); without arguments the operation is finished. */
    private progress;
    /** Let the browser repaint the progress bar before a heavy synchronous step. */
    private yieldUI;
    setPreset(id: string): GamePreset;
    get modelExtensions(): string[];
    get motionExtensions(): string[];
    /** Sort a set of files into archives, texture dictionaries, images, animations and the model. */
    addFiles(input: Iterable<BlobFile>): Promise<void>;
    /**
     * Open archives. A file that cannot be read (not an archive, for example the encrypted F.E.A.R. Online a3.Arch01, or damaged)
     * is skipped and the rest are opened;
     * the status line tells how many were opened and what was skipped.
     */
    addArchives(files: readonly BlobFile[]): Promise<void>;
    /** "Game folder" with a progress bar: the index is built in chunks so the UI does not freeze (hundreds of thousands of files). */
    addFolderAsync(files: readonly BlobFile[]): Promise<Archive>;
    /** "Game folder": indexes files without reading them. */
    addFolder(files: readonly BlobFile[]): Archive;
    /**
     * Archives inside the "Game folder" that the engine asks to open right away (ArchivePlugin.openFromFolder): F.E.A.R. Online *.arch01.
     * Returns the number of opened archives.
     */
    openFolderArchives(folder: Archive): Promise<number>;
    private archivesChanged;
    addTextures(files: readonly BlobFile[]): void;
    addTextureDictionary(file: VFile | BlobFile): Promise<void>;
    /** Pick the main file (format detection) and load the model. */
    /** Files and choices of the last load, for setModelOption. */
    private lastLoad;
    /** Change a model choice (Model.options) and rebuild it from the same files. */
    setModelOption(id: string, value: string): Promise<Model | null>;
    loadModel(files: ReadonlyArray<VFile | BlobFile>, options?: Record<string, string>, keepView?: boolean): Promise<Model | null>;
    private loadContext;
    private afterLoadContext;
    /** Add external animations to the loaded model. */
    loadMotions(file: VFile | BlobFile): Promise<Motion[]>;
    setTextureOverride(meshIndex: number, file: VFile | BlobFile): void;
    /** Find and decode a mesh texture. */
    /** Mesh texture file (the same lookup as resolveTexture): for exporting the source bytes, for example DDS. */
    textureSource(i: number): Promise<TextureSource | null>;
    private findTextureSource;
    resolveTexture(i: number): Promise<TextureResult>;
    /**
     * Mesh normal map: embedded → named by the model/material → derived from the diffuse name (_co→_nohq, __d→__n_d, _diff→_normal, _d→_n…).
     * A found image is checked for looking like a normal map and for its packing (RGB, RG/BC5, AG/DXT5nm).
     */
    resolveNormal(i: number, diffuse?: string): Promise<NormalResult>;
    /**
     * Mesh PBR surface: from the material (mesh.surface) or packed maps derived from the diffuse name (_orm, _rma, _smdi…).
     * Maps are combined into one texture (composeSurface); with no maps but with multipliers, a 1×1 texture.
     */
    resolveSurface(i: number, diffuse?: string): Promise<SurfaceResult>;
    /**
     * Last resort: an image in the model folder. Its name matches the material, or "skin.*" (Quake II rerelease: md5/skin.png),
     * or it is the only image in the folder (excluding *_glow/_n/_s/_normal/_spec maps).
     */
    private sameFolderTexture;
    /** Models and animations of the current preset in all archives. */
    archiveModels(filter?: string, limit?: number): {
        items: ArchiveItem[];
        total: number;
    };
    /** Open an archive entry: add an animation, load a model. */
    openEntry(item: ArchiveItem): Promise<void>;
}
export declare const errMsg: (e: unknown) => string;
/** Animations from the same archive folder as the model (Doom 3: *.md5anim next to *.md5mesh). */
export declare function loadSameDirMotions(ctx: AfterLoadContext, ext: string): Promise<number>;
export {};
