/**
 * The marks of the ways to sign in, in their owners' own colours: their brand
 * rules ask for it, so these are fixed and not theme tokens. The same drawings
 * as the platform's sign-in page.
 */
import Svg, { Path, Rect } from "react-native-svg";

export type Provider = "microsoft" | "oracle";

export const PROVIDER_NAMES: Record<Provider, string> = {
  microsoft: "Microsoft",
  oracle: "Oracle",
};

/** The name of the way a kept session was started with, which an older app may have written. */
export function providerName(id: string | null): string {
  return id !== null && id in PROVIDER_NAMES ? PROVIDER_NAMES[id as Provider] : "magenticX";
}

const SIZE = 20;

export function ProviderMark({ provider }: { provider: Provider }) {
  if (provider === "microsoft") {
    return (
      <Svg width={SIZE} height={SIZE} viewBox="0 0 21 21">
        <Rect x={1} y={1} width={9} height={9} fill="#F25022" />
        <Rect x={11} y={1} width={9} height={9} fill="#7FBA00" />
        <Rect x={1} y={11} width={9} height={9} fill="#00A4EF" />
        <Rect x={11} y={11} width={9} height={9} fill="#FFB900" />
      </Svg>
    );
  }
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24">
      <Path
        fill="#F80000"
        d="M16.412 4.412h-8.82a7.588 7.588 0 0 0-.008 15.176h8.828a7.588 7.588 0 0 0 0-15.176zm-.193 12.502H7.786a4.915 4.915 0 0 1 0-9.828h8.433a4.914 4.914 0 1 1 0 9.828z"
      />
    </Svg>
  );
}
