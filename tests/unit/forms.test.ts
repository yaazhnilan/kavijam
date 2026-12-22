import { describe, expect, it } from "vitest";
import { promptForDay } from "@/lib/prompts";
import { countAksharas, countMatras, countUnits, countWordSyllables, countWords, FORMS, isLanguage, isLaunchLanguage, LANGUAGE_IDS, MAIN_FORMS, MORE_FORMS, poemLang, promptLang, targetFor } from "@/lib/forms";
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

  it("counts kural seers as words", () => {
    expect(countUnits("அகர முதல எழுத்தெல்லாம் ஆதி", "seers")).toBe(4);
    expect(countUnits("பகவன் முதற்றே உலகு", "seers")).toBe(3);
  });

  it.each([
    ["बारिश", 3], // ba-ri-sha (Hindi drops the last vowel in speech; counts are estimates)
    ["चाँद", 2],
    ["স্বপ্ন", 2], // Bengali: sva-pna
    ["మనసు", 3], // Telugu: ma-na-su
    ["மழை", 2], // Tamil: ma-zhai
    ["நிலவு", 3],
    ["ಮಳೆ", 2], // Kannada
    ["മഴ", 2], // Malayalam
    ["അവൾ", 2], // Malayalam chillu closes a syllable
  ])("%s has about %i syllables", (word, n) => {
    expect(countAksharas(word)).toBe(n);
  });

  it("mixes scripts in one line", () => {
    expect(countUnits("monsoon बारिश", "syllables")).toBe(5);
    expect(countUnits("چاند", "syllables")).toBe(1); // Urdu: one per word as a rough guess
  });
});

describe("languages", () => {
  it("marks a poem's words with its language, and makes no claim for a mixed poem", () => {
    expect(poemLang("hi")).toBe("hi");
    expect(poemLang("ta")).toBe("ta");
    expect(poemLang("mixed")).toBe("");
    expect(poemLang("not a language")).toBe("");
  });

  it("marks the app's own prompts as English and a poet's prompt as the poem's language", () => {
    expect(promptLang({ language: "hi", prompt: promptForDay(new Date()), challenge_id: null })).toBe("en");
    expect(promptLang({ language: "hi", prompt: "Any words", challenge_id: "a-challenge" })).toBe("en");
    expect(promptLang({ language: "hi", prompt: "नानी के गीत", challenge_id: null })).toBe("hi");
  });

  it("launches with English first, 10 languages and mixed", () => {
    expect(LANGUAGE_IDS[0]).toBe("en");
    expect(LANGUAGE_IDS.filter((l) => l !== "mixed")).toHaveLength(10);
    expect(isLaunchLanguage("es")).toBe(true);
    expect(isLaunchLanguage("ta")).toBe(false);
  });

  it("still knows the languages of older poems", () => {
    expect(isLanguage("ta")).toBe(true);
    expect(isLanguage("xx")).toBe(false);
  });
});

describe("quick jam", () => {
  it("is the first form: three lines of up to 17 words", () => {
    expect(MAIN_FORMS[0].id).toBe("quick");
    expect(FORMS.quick.lines).toBe(3);
    expect(FORMS.quick.wordLimit).toBe(17);
  });

  it("keeps the other forms under More forms", () => {
    expect(MORE_FORMS.map((f) => f.id)).toEqual(["kural", "doha", "sher", "shloka"]);
  });

  it("counts words, treating text without spaces as one", () => {
    expect(countWords("  a train leaves   at dawn ")).toBe(5);
    expect(countWords("霧の中の山")).toBe(1);
    expect(countWords("")).toBe(0);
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

describe("matras (doha)", () => {
  it.each([
    ["राम", 3], // रा(2) म(1)
    ["कमल", 3], // 1+1+1
    ["संत", 3], // सं(2) त(1)
    ["सत्य", 3], // स(2, before a cluster) य(1)
    ["गुरु", 2],
    ["दुख", 2],
    ["काल", 3],
  ])("%s has %i matras", (w, n) => {
    expect(countMatras(w)).toBe(n);
  });

  it("counts a line of Rahim's doha as 13 + 11 = 24", () => {
    expect(countUnits("रहिमन धागा प्रेम का", "matras")).toBe(13);
    expect(countUnits("मत तोड़ो चटकाय", "matras")).toBe(11);
    expect(countUnits("रहिमन धागा प्रेम का मत तोड़ो चटकाय", "matras")).toBe(24);
  });
});

describe("daily prompt", () => {
  it("changes at the writer's own midnight", () => {
    const at = (iso: string, tz: string) => promptForDay(new Date(iso), tz);
    // 23:30 and 00:30 in New York fall on different days there.
    expect(at("2026-12-06T04:30:00Z", "America/New_York")).not.toBe(at("2026-12-06T05:30:00Z", "America/New_York"));
    // The same instant is still the same day in Tokyo.
    expect(at("2026-12-06T04:30:00Z", "Asia/Tokyo")).toBe(at("2026-12-06T05:30:00Z", "Asia/Tokyo"));
  });

  it("falls back to UTC for an unknown time zone", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    expect(promptForDay(now, "Not/AZone")).toBe(promptForDay(now, "UTC"));
  });
});

describe("@mentions", () => {
  it("finds pen names after an @ but not inside email addresses", async () => {
    const { splitMentions } = await import("@/lib/queries");
    expect(splitMentions("for @luna_bot and @Wren, mail me@site.com")).toEqual([
      { text: "for " },
      { text: "@luna_bot", pen: "luna_bot" },
      { text: " and " },
      { text: "@Wren", pen: "wren" },
      { text: ", mail me@site.com" },
    ]);
    expect(splitMentions("@ab is too short")).toEqual([{ text: "@ab is too short" }]);
    expect(splitMentions("@sol_bot")).toEqual([{ text: "@sol_bot", pen: "sol_bot" }]);
  });
});
