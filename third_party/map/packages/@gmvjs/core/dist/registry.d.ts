import { type ArchivePlugin, type EnginePlugin, type ExporterPlugin, type FormatPlugin, type GamePreset, type ImageCodec, type MaterialResolver, type TextureDictionaryPlugin } from './plugin';
import type { BlobFile, DecodedImage, Model, VFile } from './types';
import type { ImageDecoder } from './textures';
export interface Detection {
    format: FormatPlugin;
    /** 0..1 */
    confidence: number;
    /** All candidates by descending confidence (for choosing among 2–3 options). */
    candidates: Array<{
        format: FormatPlugin;
        confidence: number;
    }>;
}
export declare class Registry implements ImageDecoder {
    readonly engines: EnginePlugin[];
    readonly formats: FormatPlugin[];
    readonly archives: ArchivePlugin[];
    readonly codecs: ImageCodec[];
    readonly dictionaries: TextureDictionaryPlugin[];
    readonly games: GamePreset[];
    readonly materials: MaterialResolver[];
    readonly exporters: ExporterPlugin[];
    constructor(engines?: readonly EnginePlugin[]);
    /** Attach an engine. Attaching again with the same id replaces its plugins. */
    use(engine: EnginePlugin): this;
    remove(engineId: string): void;
    /** Export options for a model opened from engine sourceEngine: those intended for it first, then general ones. */
    exportersFor(model: Model, sourceEngine: string): Array<{
        exporter: ExporterPlugin;
        recommended: boolean;
    }>;
    format(id: string): FormatPlugin | undefined;
    game(id: string): GamePreset | undefined;
    engine(id: string): EnginePlugin | undefined;
    /** Whether the registry has at least one of the preset's formats (an assimp bridge without @gmvjs/assimp does not). */
    presetAvailable(p: GamePreset): boolean;
    /** Model extensions of the preset. */
    presetExtensions(p: GamePreset): string[];
    /** External animation extensions of the preset. */
    presetMotionExtensions(p: GamePreset): string[];
    /** First preset that opens the format. */
    presetForFormat(formatId: string, fileName?: string): GamePreset | undefined;
    /** Extensions found only on external animations (.omf, .psa, .md5anim), never on models. */
    get motionOnlyExtensions(): string[];
    get modelExtensions(): string[];
    /** Model by path pattern (extensionless MeshCache, classes/trucks/*.xml); formats limits it to the preset's formats. */
    isPathModel(path: string, formats?: readonly string[]): boolean;
    archiveExtensions(): string[];
    isArchive(name: string): boolean;
    dictionaryFor(name: string): TextureDictionaryPlugin | undefined;
    codecFor(name: string): ImageCodec | undefined;
    /** Whether this is an image (by extension): plugin codecs + browser formats. */
    isImage(name: string): boolean;
    /** Archive plugin for a file: by extension, by signature when ambiguous. */
    archiveFor(file: BlobFile): Promise<ArchivePlugin | null>;
    /**
     * Detect the model format: candidates by extension, refined by signature,
     * with a bonus for the preferred preset's formats. Without an extension all signatures are tried.
     */
    detect(file: VFile | BlobFile, prefer?: readonly string[]): Promise<Detection | null>;
    /** Decode an image: plugin codecs, then the browser's createImageBitmap. */
    decodeImage(file: VFile): Promise<DecodedImage>;
}
