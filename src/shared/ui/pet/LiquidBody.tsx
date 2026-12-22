/** The pet's body: its artwork with the liquid moving inside, drawn by Skia in one canvas. */
import {
  Canvas,
  Fill,
  FilterMode,
  ImageShader,
  MipmapMode,
  Shader,
  Skia,
  useImage,
} from "@shopify/react-native-skia";
import { PixelRatio } from "react-native";
import { useDerivedValue } from "react-native-reanimated";

import { LIQUID_SHADER } from "./liquidShader";
import { StillBody, type BodyProps } from "./StillBody";

/** The artwork's edge: a canvas with more pixels would only cost battery. */
const ARTWORK_PX = 512;
/** Smaller than this the flow cannot be seen, so the image stays still. */
const STILL_BELOW = 32;
/** Mipmaps keep the edge smooth when the artwork is drawn much smaller than it is. */
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };

const effect = Skia.RuntimeEffect.Make(LIQUID_SHADER);

export function LiquidBody({ size, liquid }: BodyProps) {
  const image = useImage(require("@/assets/images/pet.webp"));
  const side = Math.min(size, ARTWORK_PX / PixelRatio.get());
  const uniforms = useDerivedValue(() => ({ ...liquid.get(), side }));

  if (!image || !effect || size < STILL_BELOW) return <StillBody size={size} liquid={liquid} />;
  const inset = (size - side) / 2;
  return (
    <Canvas
      colorSpace="srgb"
      style={{
        position: "absolute",
        left: inset,
        top: inset,
        width: side,
        height: side,
        transform: [{ scale: size / side }],
      }}
    >
      <Fill>
        <Shader source={effect} uniforms={uniforms}>
          <ImageShader
            image={image}
            fit="fill"
            rect={{ x: 0, y: 0, width: side, height: side }}
            sampling={SAMPLING}
          />
        </Shader>
      </Fill>
    </Canvas>
  );
}
