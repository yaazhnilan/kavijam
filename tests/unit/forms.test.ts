import { describe, expect, it } from "vitest";
import { countUnits, countWordSyllables, FORMS, targetFor } from "@/lib/forms";
import { containsProfanity } from "@/lib/profanity";

describe("syllable counter", () => {
  it.each([
    ["the", 1],
    ["monsoon", 2],
    ["grandmother", 3],
    ["poetry", 3],
    ["rain", 1],
    ["beautiful", 3],
  ])("%s has %i syllables", (word, n) => {
    expect(countWordSyllables(word)).toBe(n);
  });

  it("counts a classic 5-7-5 haiku", () => {
    expect(countUnits("an old silent pond", "syllables")).toBe(5);
    expect(countUnits("a frog jumps into the pond", "syllables")).toBe(7);
    expect(countUnits("splash! silence again", "syllables")).toBe(5);
  });

  it("counts Tamil text by words (seers)", () => {
    expect(countUnits("அகர முதல எழுத்தெல்லாம் ஆதி", "syllables")).toBe(4);
    expect(countUnits("பகவன் முதற்றே உலகு", "seers")).toBe(3);
  });
});

describe("forms", () => {
  it("knows each form's target per line", () => {
    expect(targetFor("haiku", 2)).toBe(7);
    expect(targetFor("kural", 1)).toBe(4);
    expect(targetFor("kural", 2)).toBe(3);
    expect(targetFor("free", 1)).toBeUndefined();
    expect(FORMS.tanka.lines).toBe(5);
  });
});

describe("profanity filter", () => {
  it("flags blocked words but not innocent ones", () => {
    expect(containsProfanity("what the shit")).toBe(true);
    expect(containsProfanity("a quiet evening by the sea")).toBe(false);
    expect(containsProfanity("Scunthorpe assessment")).toBe(false);
  });
});
