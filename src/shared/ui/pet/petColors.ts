/**
 * The pet's own colours. They are not theme tokens on purpose: the app is black
 * and white, colour belongs to the pet, and the pet is the same in both themes.
 * The glows are picked from its artwork (assets/images/pet.webp).
 */
export const PET_COLORS = {
  royal: "#1940c8",
  violet: "#7d37f9",
  pink: "#fe8af4",
  /** The face: white glass, a little cooler at the bottom. */
  eye: "#ffffff",
  eyeLow: "#e0ebff",
  /** The dark patch behind the face, for the still image (the shader draws its own). */
  calm: "#090b25",
} as const;
