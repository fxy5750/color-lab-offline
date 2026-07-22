declare module "culori" {
  export function converter<T = unknown>(
    mode: string,
  ): (color: unknown) => T | undefined;

  export function differenceCiede2000(
    Kl?: number,
    Kc?: number,
    Kh?: number,
  ): (colorA: unknown, colorB: unknown) => number;
}
