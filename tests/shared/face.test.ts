/** The letters that stand for someone without a photo. */
import { initialsOf } from "@/shared/ui/Face";

it.each([
  ["Maria Lekka", "ML"],
  ["  maria   lekka papa ", "ML"],
  ["έλενα", "Έ"],
  ["", ""],
])("makes initials of %p", (name, initials) => {
  expect(initialsOf(name)).toBe(initials);
});
