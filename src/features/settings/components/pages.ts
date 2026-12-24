/** The pages of the settings, and what each one can ask for. */
export type PageName =
  | "home"
  | "personal"
  | "instructions"
  | "voice"
  | "providers"
  | "provider"
  | "archive"
  | "links"
  | "link"
  | "privacy"
  | "account"
  | "name"
  | "security"
  | "help";

/** `id` and `title`: the one thing the page is about, where there are many. */
export type Page = { name: PageName; id?: string; title?: string };
export type Go = (page: Page) => void;
