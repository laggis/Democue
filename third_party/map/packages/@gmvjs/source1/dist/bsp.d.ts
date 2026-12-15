import type { LoadContext } from '@gmvjs/core/plugin';
import type { Model, ScreenFx, VFile } from '@gmvjs/core/types';
/** Source matrix (QAngle pitch/yaw/roll, degrees) + translation, by columns. */
export declare function angleMatrix(ang: number[], org: number[], scale?: number): number[];
/** Water and refracting glass (Refract) from a VMT: tints, distortion strength, fog, normal map scrolling. */
export declare function vmtScreenFx(text: string, shader: string, hasBase: boolean): ScreenFx | null;
export declare function loadSourceBsp(main: VFile, ctx: LoadContext): Promise<Model>;
