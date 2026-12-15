export declare function vmtBase(text: string): string;
/** KeyValues key value (quotes are optional, // comments are skipped). */
export declare function vmtKey(text: string, key: string): string;
export interface VmtInfo {
    shader: string;
    base: string;
    include: string;
    alphaTest: boolean;
    translucent: boolean;
}
export declare function vmtInfo(text: string): VmtInfo;
/** Material/texture path: "Models\\X\\Y" -> "models/x/y" (without materials/ and extension). */
export declare const matStem: (p: string) => string;
