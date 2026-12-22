/** The app's icons: one line weight, drawn on a 22-point grid. Always beside a label or on a labelled button. */
import Svg, { Path } from "react-native-svg";

const PATHS = {
  bell: "M5.5 15V10a5.500 5.500 0 0 1 11 0v5l1.500 1.500H4zM9.200 19h3.600",
  back: "M13.5 4.5L7 11l6.5 6.5",
  camera:
    "M4 7.500h3l1.500-2h5l1.500 2h3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM11 9.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  check: "M4.5 11.500l4.5 4.500L17.5 6.5",
  chevron: "M5.5 8.500L11 14l5.5-5.5",
  close: "M6 6l10 10M16 6L6 16",
  file: "M6 3h7l4 4v12H6zM13 3v4h4",
  find: "M9.800 3.800a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM14.200 14.200L18.500 18.500",
  image:
    "M5 4h12a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 17 18H5a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 5 4zM4 15.500l4.500-4.500 3.500 3.500 2-2 4 4M14 8.500h.01",
  menu: "M3.500 7.500h15M3.500 14.500h10",
  mic: "M11 3a2.5 2.5 0 0 1 2.5 2.500v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 11 3zM5.5 10.500a5.5 5.5 0 0 0 11 0M11 16v3",
  micOff:
    "M8.5 8v2.500a2.5 2.5 0 0 0 4 2M13.5 8.500v-3a2.5 2.5 0 0 0-4.9-.700M5.5 10.500a5.5 5.5 0 0 0 9 4.200M11 16v3M4 4l14 14",
  pen: "M4 18l1-4L14.5 4.500l3 3L8 17z",
  person: "M11 4a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM4.500 18.500a6.500 6.500 0 0 1 13 0",
  plus: "M11 5v12M5 11h12",
  send: "M11 18V5M5.5 10L11 4.500l5.5 5.5",
  stop: "M7.500 6.500h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z",
  settings:
    "M3 7h9M16.500 7H19M3 15h2.500M10 15h9M14.200 4.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400zM7.800 12.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
