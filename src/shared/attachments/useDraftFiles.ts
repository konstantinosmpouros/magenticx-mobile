/** The files chosen for the message being written. They go with it, or away with its draft. */
import { create } from "zustand";

export type PickedFile = {
  id: string;
  uri: string;
  name: string;
  /** Bytes, when the phone tells. */
  size?: number;
  /** What kind of file it is, when the phone tells. */
  mime?: string;
  image: boolean;
};

/** Why something the person chose is not there. */
export type FilesNotice = "limit" | "camera" | "busy";

/** The platform's own limits for one message. */
export const MAX_FILES = 5;
export const MAX_MEGABYTES = 25;

type DraftFiles = {
  files: PickedFile[];
  notice: FilesNotice | null;
  add: (picked: Omit<PickedFile, "id">[]) => void;
  remove: (id: string) => void;
  say: (notice: FilesNotice) => void;
  clear: () => void;
};

let counter = 0;

export const useDraftFiles = create<DraftFiles>()((set) => ({
  files: [],
  notice: null,
  add: (picked) =>
    set(({ files }) => {
      const kept = [...files];
      let bytes = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
      for (const file of picked) {
        const next = bytes + (file.size ?? 0);
        if (kept.length === MAX_FILES || next > MAX_MEGABYTES * 1024 * 1024) continue;
        kept.push({ ...file, id: `file-${(counter += 1)}` });
        bytes = next;
      }
      const all = kept.length === files.length + picked.length;
      return { files: kept, notice: all ? null : "limit" };
    }),
  remove: (id) =>
    set(({ files }) => ({ files: files.filter((file) => file.id !== id), notice: null })),
  say: (notice) => set({ notice }),
  clear: () => set({ files: [], notice: null }),
}));
