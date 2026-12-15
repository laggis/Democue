import type { EnginePlugin, ExportField, ExporterPlugin, GamePreset } from './plugin';
/** Add an engine's texts (called by the registry when the engine is attached). */
export declare function registerTexts(e: EnginePlugin): void;
export type Locale = 'ru' | 'en';
export declare function setLocale(l: Locale): void;
export declare function getLocale(): Locale;
/** Text by key with {parameter} substitution. */
export declare function tr(key: string, params?: Record<string, string | number>): string;
/** Game preset texts in the current language. */
export declare function presetText(p: GamePreset): {
    title: string;
    hint: string;
    group: string;
    archiveLabel?: string;
    motionLabel?: string;
};
export declare function engineTitle(e: EnginePlugin | undefined, id?: string): string;
/** Name, description and field labels of an export option in the current language. */
export declare function exporterText(x: ExporterPlugin): {
    title: string;
    description: string;
    field(f: ExportField): {
        label: string;
        hint?: string;
        placeholder?: string;
    };
};
