/**
 * A picture over the whole screen, on black in both themes, as on the platform.
 *
 * Written here because the good ready ones are native packages, which Expo Go does not have.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { handOver } from "@/shared/files";
import { colors, TOUCH } from "@/shared/theme/tokens";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";

import { Picture } from "./Picture";
import { closeViewer, useViewer } from "./useViewer";

const MOVE = { duration: 260, easing: Easing.bezier(0.22, 1, 0.36, 1) };
const AWAY_MS = 200;
const paint = colors.dark;

export function ViewerHost() {
  const open = useViewer((viewer) => viewer.open);
  /** Stays until it has faded. */
  const [shown, setShown] = useState(open);
  if (open && open !== shown) setShown(open);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setShown(null), AWAY_MS);
    return () => clearTimeout(timer);
  }, [open]);
  if (!shown) return null;
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeViewer}
    >
      <Viewer {...shown} leaving={!open} />
    </Modal>
  );
}

type ViewerProps = NonNullable<ReturnType<typeof useViewer.getState>["open"]> & {
  leaving: boolean;
};

function Viewer({ pictures, at: first, leaving }: ViewerProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [at, setAt] = useState(first);
  const [closer, setCloser] = useState(false);
  /** A tap leaves only the picture. */
  const [bare, setBare] = useState(false);
  const there = useSharedValue(0);
  const pulled = useSharedValue(0);
  const file = pictures[at];

  useEffect(() => {
    there.set(withTiming(leaving ? 0 : 1, leaving ? { duration: AWAY_MS - 30 } : MOVE));
  }, [leaving, there]);
  const ground = useAnimatedStyle(() => ({ opacity: there.get() * (1 - pulled.get() * 0.75) }));
  const row = useAnimatedStyle(() => ({
    opacity: there.get(),
    transform: [{ scale: 0.94 + 0.06 * there.get() }],
  }));
  const around = useAnimatedStyle(() => ({ opacity: there.get() * (1 - pulled.get() * 3) }));

  const give = async () => {
    if (!(await handOver(file))) toast(t("file.failed"));
  };
  return (
    <GestureHandlerRootView pointerEvents={leaving ? "none" : "auto"} style={styles.fill}>
      <Animated.View style={[styles.ground, ground]} />
      <Animated.View accessibilityViewIsModal style={[styles.fill, row]}>
        <FlatList
          horizontal
          pagingEnabled
          data={pictures}
          initialScrollIndex={first}
          scrollEnabled={!closer && pictures.length > 1}
          showsHorizontalScrollIndicator={false}
          keyExtractor={({ id }) => id}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          onMomentumScrollEnd={({ nativeEvent }) =>
            setAt(Math.round(nativeEvent.contentOffset.x / width))
          }
          renderItem={({ item }) => (
            <Picture
              file={item}
              screen={{ width, height }}
              pulled={pulled}
              onCloser={setCloser}
              onTap={() => setBare((now) => !now)}
              onClose={closeViewer}
            />
          )}
        />
      </Animated.View>
      {bare ? null : (
        <Animated.View pointerEvents="box-none" style={[styles.top, { top: top + 6 }, around]}>
          <Round icon="close" label={t("common.close")} onPress={closeViewer} />
          {pictures.length > 1 ? (
            <View style={styles.count}>
              <Txt variant="small" style={styles.light}>
                {t("question.step", { number: at + 1, total: pictures.length })}
              </Txt>
            </View>
          ) : null}
          <Round icon="share" label={t("file.share")} onPress={() => void give()} />
        </Animated.View>
      )}
    </GestureHandlerRootView>
  );
}

/** Its own ground, to be seen on a white picture too. */
function Round({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} color={paint.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  ground: { ...StyleSheet.absoluteFill, backgroundColor: paint.background },
  top: {
    position: "absolute",
    left: 14,
    right: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  round: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: paint.soft,
  },
  count: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: paint.soft,
  },
  light: { color: paint.ink },
});
