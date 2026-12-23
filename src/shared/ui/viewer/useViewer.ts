/** The pictures being looked at, and the one it opened with. */
import { Keyboard } from "react-native";
import { create } from "zustand";

import type { PickedFile } from "@/shared/attachments";

type Viewer = { pictures: PickedFile[]; at: number };

export const useViewer = create<{ open: Viewer | null }>()(() => ({ open: null }));

/** Look at one of these files. The ones that are not pictures are left out. */
export function viewPicture(files: PickedFile[], id: string): void {
  const pictures = files.filter(({ image }) => image);
  const at = pictures.findIndex((file) => file.id === id);
  if (at < 0) return;
  Keyboard.dismiss();
  useViewer.setState({ open: { pictures, at } });
}

export const closeViewer = (): void => useViewer.setState({ open: null });
