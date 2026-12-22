/**
 * The magnet, drawn in the theme's text colour: black on light, white on dark.
 * The paths are the logo's master geometry, the same as the platform's.
 */
import Svg, { Circle, Path } from "react-native-svg";

import { useTheme } from "@/shared/theme/useTheme";

type BrandMarkProps = {
  size: number;
  /** Read by screen readers. Leave it out when the name is written next to the mark. */
  label?: string;
};

export function BrandMark({ size, label }: BrandMarkProps) {
  const { colors } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      accessible={label ? true : undefined}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <Path
        fill={colors.ink}
        d="M14 41a26 26 0 0 1 52 0V57a3 3 0 0 1 -3 3H54a3 3 0 0 1 -3 -3V41a11 11 0 0 0 -22 0V57a3 3 0 0 1 -3 3H17a3 3 0 0 1 -3 -3Z"
      />
      <Circle fill={colors.ink} cx={40} cy={56.9} r={8.1} />
    </Svg>
  );
}
