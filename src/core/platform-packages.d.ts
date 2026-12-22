/**
 * Packages the platform's shared types mention but this app does not install.
 * They appear in types only, for screens that exist on the web (the canvas, the
 * persona, icon pickers), so an opaque type is enough and nothing reaches the app.
 */
declare module "lucide-react" {
  export type LucideIcon = unknown;
}

declare module "framer-motion" {
  export type TargetAndTransition = unknown;
}

declare module "platejs" {
  export type TRange = unknown;
}

declare module "shiki" {
  export type BundledLanguage = string;
}
