/**
 * Local SIL OFL 1.1 fonts (@fontsource/inter & @fontsource/plus-jakarta-sans)
 * imported globally in app/layout.tsx and mapped to --font-inter / --font-plus-jakarta
 * in app/globals.css. Eliminates build-time network dependency on fonts.gstatic.com.
 */
export const inter = {
  variable: "moy-font-inter",
  className: "moy-font-inter",
} as const;

export const plusJakartaSans = {
  variable: "moy-font-plus-jakarta",
  className: "moy-font-plus-jakarta",
} as const;
