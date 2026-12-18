declare module "culori" {
  export const colorsNamed: Readonly<Record<string, number>>;
  export function converter<T = unknown>(
    mode: string,
  ): (color: unknown) => T | undefined;

  export function differenceCiede2000(
    Kl?: number,
    Kc?: number,
    Kh?: number,
  ): (colorA: unknown, colorB: unknown) => number;
}
