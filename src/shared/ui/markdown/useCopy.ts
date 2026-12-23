import * as Clipboard from "expo-clipboard";
import { useTranslation } from "react-i18next";

import { toast } from "../toast";

export function useCopy(): (text: string) => void {
  const { t } = useTranslation();
  return (text) =>
    void Clipboard.setStringAsync(text).then(() => toast(t("markdown.copied"), true));
}
