/** `android.util.Log` / Timber */
export const Log = {
  d: (tag: string, msg: string, e?: unknown) => console.debug(`[${tag}] ${msg}`, e ?? ''),
  i: (tag: string, msg: string, e?: unknown) => console.info(`[${tag}] ${msg}`, e ?? ''),
  w: (tag: string, msg: string, e?: unknown) => console.warn(`[${tag}] ${msg}`, e ?? ''),
  e: (tag: string, msg: string, e?: unknown) => console.error(`[${tag}] ${msg}`, e ?? ''),
};

export const Timber = {
  d: (msg: string, ...args: unknown[]) => console.debug(msg, ...args),
  i: (msg: string, ...args: unknown[]) => console.info(msg, ...args),
  w: (msg: string | unknown, ...args: unknown[]) => console.warn(msg, ...args),
  e: (msg: string | unknown, ...args: unknown[]) => console.error(msg, ...args),
};
