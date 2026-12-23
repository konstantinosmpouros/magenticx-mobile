/** Finding words: the capitals and accents do not matter, and what is marked is exactly what is written. */
import { cutAt, holds } from "@/shared/find";

it("finds words whatever the capitals, the accents and the last sigma", () => {
  expect(holds("Ο Ήλιος απέχει πολύ", "ηλιοσ")).toBe(true);
  expect(holds("Café au lait", "CAFE")).toBe(true);
  expect(holds("Tea", "coffee")).toBe(false);
});

it("cuts the text where the words are and loses nothing of it", () => {
  const text = "Ήλιος, ηλιος και 🌞 ΗΛΙΟΣ";
  const parts = cutAt(text, "ήλιος");
  expect(parts.map((part) => part.text).join("")).toBe(text);
  expect(parts.filter(({ found }) => found).map((part) => part.text)).toEqual([
    "Ήλιος",
    "ηλιος",
    "ΗΛΙΟΣ",
  ]);
  expect(cutAt("abc", "  ")).toEqual([{ text: "abc", found: false }]);
});
