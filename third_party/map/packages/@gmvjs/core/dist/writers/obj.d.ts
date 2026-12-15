import type { ExportContext, ExportResult, ExportValues } from '../plugin';
import type { Model } from '../types';
export declare function exportObj(model: Model, v: ExportValues, ctx: ExportContext): Promise<ExportResult>;
