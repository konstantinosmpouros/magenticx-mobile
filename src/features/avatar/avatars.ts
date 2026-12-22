/**
 * The characters of the avatar mode, as still pictures until the platform has the
 * live ones. The pet lives in each of them: Orbo carries it in the chest, Magno
 * between the legs, so choosing this mode sends the pet there.
 */
import type { ImageSourcePropType } from "react-native";

import type { PetSpot } from "@/shared/ui/dock";

type Avatar = {
  id: string;
  name: string;
  picture: ImageSourcePropType;
  /** Where its orb is, and how wide, as shares of the picture. */
  orb: { x: number; y: number; width: number };
};

export const AVATARS: readonly [Avatar, Avatar] = [
  {
    id: "orbo",
    name: "Orbo",
    picture: require("@/assets/images/avatars/orbo.webp"),
    orb: { x: 0.52, y: 0.627, width: 0.125 },
  },
  {
    id: "magno",
    name: "Magno",
    picture: require("@/assets/images/avatars/magno.webp"),
    orb: { x: 0.502, y: 0.703, width: 0.17 },
  },
];

/** The pictures are 820 by 900, with the character's feet at this share of the height. */
const RATIO = 900 / 820;
const FEET = 0.81;
/** From the feet to the controls. */
const FLOOR = 84;
/** The pet's body takes this much of its own box. */
const PET_BODY = 0.7;

export type PictureBox = { left: number; top: number; width: number; height: number };

/** The character stands above the controls, a little larger than the screen is wide. */
export function pictureBox(screenWidth: number, controlsTop: number): PictureBox {
  const width = screenWidth * 1.1;
  const height = width * RATIO;
  return {
    width,
    height,
    left: (screenWidth - width) / 2,
    top: controlsTop - height * FEET - FLOOR,
  };
}

export function orbSpot({ orb }: Avatar, box: PictureBox): PetSpot {
  return {
    x: box.left + box.width * orb.x,
    y: box.top + box.height * orb.y,
    size: (box.width * orb.width) / PET_BODY,
  };
}
