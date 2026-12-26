/** The pages of the settings, and what each one can ask for. */
export type PageName =
  | "home"
  | "notifications"
  | "personal"
  | "instructions"
  | "voice"
  | "providers"
  | "provider"
  | "archive"
  | "links"
  | "link"
  | "export"
  | "account"
  | "name"
  | "security"
  | "help";

/** `id` and `title`: the one thing the page is about, where there are many. */
export type Page = { name: PageName; id?: string; title?: string };
export type Go = (page: Page) => void;
