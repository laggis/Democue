import type { LoadContext } from '@gmvjs/core/plugin';
import type { Model, VFile } from '@gmvjs/core/types';
/** A single model file. */
export declare function loadVmdl(main: VFile, ctx: LoadContext): Promise<Model>;
/** A map: maps/<name>.vmap_c (or world.vwrld_c) → world nodes and entities. */
export declare function loadVmap(main: VFile, ctx: LoadContext): Promise<Model>;
