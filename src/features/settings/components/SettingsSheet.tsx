/**
 * The platform's settings that make sense on a phone. What needs a large screen
 * stays in the platform, and the last line of the first page says so.
 */
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Sheet, usePanels } from "@/shared/ui/panels";
import { useReading } from "@/shared/voice";

import { Account, Name } from "./Account";
import { Archive } from "./Archive";
import { Help } from "./Help";
import { Home } from "./Home";
import { Instructions } from "./Instructions";
import { LinkPage, Links } from "./Links";
import { Notifications } from "./Notifications";
import type { Page } from "./pages";
import { Personal } from "./Personal";
import { ExportData } from "./Export";
import { ProviderPage, Providers } from "./Providers";
import { Security } from "./Security";
import { Voices } from "./Voices";

const FIRST: Page[] = [{ name: "home" }];

type SettingsSheetProps = {
  /** Who is signed in, and the way they did it, by its own name. */
  account: { name: string; provider: string };
  onSignOut: () => void;
};

export function SettingsSheet({ account, onSignOut }: SettingsSheetProps) {
  const { t } = useTranslation();
  const open = usePanels((panels) => panels.sheet === "settings");
  const close = usePanels((panels) => panels.closeSheet);
  const closeAll = usePanels((panels) => panels.closeAll);
  const router = useRouter();
  /** The way here, from the first page to this one. */
  const [way, setWay] = useState(FIRST);
  // It opens at its beginning, whatever it was left at.
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setWay(FIRST);
  }
  const page = way[way.length - 1];
  const go = (next: Page) => setWay((now) => [...now, next]);
  const back = () => setWay((now) => (now.length > 1 ? now.slice(0, -1) : now));
  const read = (id: string) => {
    closeAll();
    router.dismissTo("/");
    router.push(`/chat/${encodeURIComponent(id)}`);
  };
  const titles: Record<Page["name"], string> = {
    home: t("settings.title"),
    notifications: t("notifications.title"),
    personal: t("settings.personal.title"),
    instructions: t("settings.personal.instructions"),
    voice: t("settings.voice.title"),
    providers: t("settings.providers.title"),
    provider: page.title ?? "",
    archive: t("settings.archive"),
    links: t("settings.links.title"),
    link: page.title ?? "",
    export: t("settings.export.title"),
    account: t("settings.account.title"),
    name: t("settings.account.name"),
    security: t("settings.security.title"),
    help: t("settings.help.title"),
  };
  const id = page.id ?? "";
  return (
    <Sheet
      open={open}
      tall
      page={`${page.name} ${id}`}
      title={titles[page.name]}
      onClose={() => {
        // A voice that was being tried stops with the page it was on.
        useReading.getState().stop();
        close();
      }}
      onBack={
        way.length > 1
          ? () => {
              useReading.getState().stop();
              back();
            }
          : undefined
      }
    >
      {page.name === "home" ? <Home {...{ account, go, onSignOut }} /> : null}
      {page.name === "notifications" ? <Notifications /> : null}
      {page.name === "personal" ? <Personal go={go} /> : null}
      {page.name === "instructions" ? <Instructions onDone={back} /> : null}
      {page.name === "voice" ? <Voices /> : null}
      {page.name === "providers" ? <Providers go={go} /> : null}
      {page.name === "provider" ? <ProviderPage id={id} /> : null}
      {page.name === "archive" ? <Archive onOpen={read} /> : null}
      {page.name === "links" ? <Links go={go} /> : null}
      {page.name === "link" ? <LinkPage id={id} onOpen={read} onDone={back} /> : null}
      {page.name === "export" ? <ExportData /> : null}
      {page.name === "account" ? <Account name={account.name} go={go} /> : null}
      {page.name === "name" ? <Name onDone={back} /> : null}
      {page.name === "help" ? <Help /> : null}
      {page.name === "security" ? <Security onLeft={closeAll} /> : null}
    </Sheet>
  );
}
