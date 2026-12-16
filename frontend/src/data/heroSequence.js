// Single source of truth for the hero image sequence.
// To use new frames: drop them in public/hero/<variant>/ (see README) and edit these values.
export const HERO_SEQUENCE = {
  basePath: `${import.meta.env.BASE_URL}hero`,
  frameCount: 40,
  prefix: 'frame-',
  pad: 4,
  // Tried in order; the loader falls back to the next one if the first frame fails to load.
  formats: ['webp'],
  // Scroll length in viewport heights.
  scrollVh: { desktop: 1000, mobile: 800 },
  // Subtle zoom applied over the whole sequence.
  zoom: { from: 1, to: 1.07 },
  // Fraction of progress at the end where the last frame is held.
  endHold: 0.06,
  // Higher = snappier follow of the scroll position.
  smoothing: 7,
  variants: {
    xl: { width: 2560, height: 1440, ahead: 6, behind: 3 },
    hd: { width: 1920, height: 1080, ahead: 10, behind: 4 },
    mobile: { width: 810, height: 1440, ahead: 12, behind: 6 },
  },
};

export const frameUrl = (variant, index, format = HERO_SEQUENCE.formats[0]) =>
  `${HERO_SEQUENCE.basePath}/${variant}/${HERO_SEQUENCE.prefix}${String(index + 1).padStart(
    HERO_SEQUENCE.pad,
    '0'
  )}.${format}`;

// Pick the lightest variant that still covers the canvas in device pixels.
export function pickVariant(deviceWidth, deviceHeight) {
  if (deviceHeight > deviceWidth * 1.1) return 'mobile';
  return deviceWidth > 1920 ? 'xl' : 'hd';
}
