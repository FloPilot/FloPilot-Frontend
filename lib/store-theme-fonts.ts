import {
  Barlow_Condensed,
  Libre_Baskerville,
  Newsreader,
  Nunito,
  Oswald,
} from "next/font/google";

const storeSerif = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-store-serif",
  display: "swap",
});

const storeEditorial = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-store-editorial",
  display: "swap",
});

const storeCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-store-condensed",
  display: "swap",
});

const storeDisplay = Oswald({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-store-display",
  display: "swap",
});

const storeRounded = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-store-rounded",
  display: "swap",
});

/** Attach to a storefront or preview so theme font stacks resolve. */
export const storeThemeFontClassName = [
  storeSerif.variable,
  storeEditorial.variable,
  storeCondensed.variable,
  storeDisplay.variable,
  storeRounded.variable,
].join(" ");
