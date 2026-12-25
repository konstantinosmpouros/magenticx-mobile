/** A part of the first screen: not there while the logo stands alone, and then it glides in. Later it is simply there. */
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { useArrival } from "./arrivalStore";
import { glideIn, type Way } from "./glide";

type ArrivesProps = {
  from: Way;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function Arrives({ from, delay, style, children }: ArrivesProps) {
  const stage = useArrival((arrival) => arrival.stage);
  if (stage === "logo") return null;
  return (
    <Animated.View
      entering={stage === "flow" ? glideIn(from, delay) : undefined}
      pointerEvents="box-none"
      style={style}
    >
      {children}
    </Animated.View>
  );
}
