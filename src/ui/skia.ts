/** Makes Skia ready to draw. On phones it's built in (the web has its own version, skia.web.ts). */
export function loadSkia(): Promise<void> {
  return Promise.resolve();
}
