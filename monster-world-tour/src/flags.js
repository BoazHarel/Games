/** Build flag for real badges vs look-alikes. Chunk 4 owns the SVG files. */
export const USE_REAL_LOGOS = true;

/**
 * @param {{ name: string, altName: string, realLogoId: string, altLogoId: string }} maker
 * @param {boolean | null | undefined} useReal A save value of null or undefined defers to USE_REAL_LOGOS.
 * @returns {{ name: string, logoId: string }}
 */
export function makerView(maker, useReal) {
  const real = useReal == null ? USE_REAL_LOGOS : Boolean(useReal);
  if (real) {
    return { name: maker.name, logoId: maker.realLogoId };
  }
  return { name: maker.altName, logoId: maker.altLogoId };
}
