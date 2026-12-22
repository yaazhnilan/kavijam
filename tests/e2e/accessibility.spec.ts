import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signUpPoet } from "./helpers";

test.describe.configure({ mode: "parallel" });

const newId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

/** Starts a quick Hindi jam and returns its address and invite code. */
async function startHindiJam(page: Page, title: string) {
  await page.goto("/jams/new");
  await page.getByLabel("Language").selectOption("hi");
  await page.getByLabel("Title (optional)").fill(title);
  await page.getByPlaceholder("Open the poem…").fill("छत पर पहली बारिश");
  await page.getByRole("button", { name: "Start the jam" }).click();
  await page.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  return { url: new URL(page.url()).pathname, code: (await page.getByLabel("Invite code").textContent())!.trim() };
}

async function joinJam(page: Page, code: string) {
  await page.goto("/jams");
  await page.getByLabel("Have an invite code?").fill(code);
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await page.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
}

async function write(page: Page, line: string) {
  await page.getByPlaceholder("Write the next line…").fill(line);
  await page.getByRole("button", { name: "Add line" }).click();
}

test("main screens pass the automatic check in light and dark, and fit at twice the text size", async ({ browser }) => {
  test.setTimeout(150_000);
  const id = newId();
  const [{ page: asha }, { page: ravi }] = await Promise.all([signUpPoet(browser, `asha_${id}`), signUpPoet(browser, `ravi_${id}`)]);

  const done = await startHindiJam(asha, `Barish ${id}`);
  await joinJam(ravi, done.code);
  await write(ravi, "नानी गुनगुनाती हैं");
  await expect(asha.getByText("नानी गुनगुनाती हैं")).toBeVisible({ timeout: 15_000 });
  await write(asha, "पुराने गीत लौट आए");
  await expect(asha.getByRole("button", { name: /Like/ })).toBeVisible();
  await asha.getByRole("button", { name: "Joy" }).click();
  await asha.getByLabel("Add a comment").fill("Written with rain on the window");
  await asha.getByRole("button", { name: "Post" }).click();
  await expect(asha.getByText("Written with rain on the window")).toBeVisible();

  const open = await startHindiJam(asha, `Khula ${id}`);
  await ravi.goto(`/u/asha_${id}`);
  await ravi.getByRole("button", { name: "Message" }).click();
  await ravi.waitForURL(/\/messages\/[0-9a-f-]{36}$/);
  const chat = new URL(ravi.url()).pathname;
  await ravi.getByRole("textbox", { name: "Message" }).fill("Loved this one");
  await ravi.getByRole("button", { name: "Send" }).click();
  await expect(ravi.getByTestId("chat-messages").getByText("Loved this one")).toBeVisible();

  const screens = ["/feed", "/feed?view=swipe", done.url, open.url, "/jams", "/jams/new", `/u/asha_${id}`, "/messages", chat, "/notifications", "/search?q=ra&tab=poems", "/circles", "/challenges", "/rewards", "/settings", "/plus"];
  const problems: string[] = [];
  for (const path of screens) {
    await ravi.goto(path);
    for (const colorScheme of ["light", "dark"] as const) {
      await ravi.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const { violations } = await new AxeBuilder({ page: ravi }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of violations) for (const n of v.nodes) problems.push(`${path} ${colorScheme} ${v.id}: ${n.target.join(" ")} ${n.any[0]?.message ?? v.help}`);
    }
    const wide = await ravi.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
      const by = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const cut = [...document.querySelectorAll<HTMLElement>("main :is(a, button, input, select, textarea, h1, h2, p, label)")].filter((el) => {
        if (el.closest(".sr-only, .overflow-x-auto, details:not([open]) > form")) return false;
        const box = (el.parentElement!.closest(".sheet, .card, main") ?? document.body).getBoundingClientRect();
        return el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().right > box.right + 1;
      });
      return { by, cut: cut.map((el) => el.outerHTML.slice(0, 160)) };
    });
    if (wide.by > 1) problems.push(`${path} scrolls ${wide.by}px sideways at 200% text`);
    for (const el of wide.cut) problems.push(`${path} scrolls out of its box at 200% text: ${el}`);
  }
  expect(problems.join("\n")).toBe("");
});

/** Presses Tab until the focus is on `target`, checking that every stop on the way can be seen. */
async function tabTo(page: Page, target: ReturnType<Page["locator"]>) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const shown = el.classList.contains("sr-only") ? el.closest("label")! : el;
      const { outlineStyle, outlineWidth } = getComputedStyle(shown);
      return { name: el.outerHTML.slice(0, 120), body: el === document.body, outlined: outlineStyle !== "none" && parseFloat(outlineWidth) >= 2 };
    });
    if (!stop.body) expect(stop.outlined, `outline on ${stop.name}`).toBe(true);
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error("Tab never reached it");
}

test("a poet can open a jam, write a line and add it with only the keyboard", async ({ browser }) => {
  const id = newId();
  const [{ page: asha }, { page: ravi }] = await Promise.all([signUpPoet(browser, `ka_${id}`), signUpPoet(browser, `kr_${id}`)]);
  await startHindiJam(asha, `Kunji ${id}`);

  await ravi.goto("/jams");
  await ravi.keyboard.press("Tab");
  await expect(ravi.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await expect(ravi.getByRole("link", { name: "Skip to content" })).toBeInViewport();
  await ravi.keyboard.press("Enter");
  await expect(ravi.locator("main")).toBeFocused();
  const row = ravi.getByRole("link", { name: new RegExp(`Kunji ${id}`) });
  await tabTo(ravi, row);
  await ravi.keyboard.press("Enter");
  await ravi.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  await tabTo(ravi, ravi.getByRole("button", { name: "Join this jam" }));
  await ravi.keyboard.press("Enter");
  const box = ravi.getByRole("textbox", { name: "Write the next line…" });
  await expect(box).toBeVisible();
  await tabTo(ravi, box);
  await ravi.keyboard.type("नानी गुनगुनाती हैं");
  await tabTo(ravi, ravi.getByRole("button", { name: "Add line" }));
  await ravi.keyboard.press("Enter");
  await expect(ravi.getByText("You wrote the last line")).toBeVisible();
});

test("a screen reader gets the poem's language, new lines and messages, and hears once that someone is writing", async ({ browser }) => {
  const id = newId();
  const [{ page: asha }, { page: ravi }] = await Promise.all([signUpPoet(browser, `sa_${id}`), signUpPoet(browser, `sr_${id}`)]);
  const jam = await startHindiJam(asha, `Boli ${id}`);
  await expect(asha.getByRole("link", { name: `Boli ${id}` })).toHaveAttribute("lang", "hi");
  const poem = asha.getByTestId("poem-card").locator("ol[aria-live=polite]");
  await expect(poem.locator("p[lang=hi]")).toContainText("छत पर पहली बारिश");

  // Everything any live region says from here on.
  await asha.evaluate(() => {
    const w = window as unknown as { said: string[] };
    w.said = [];
    new MutationObserver((changes) => {
      for (const c of changes) {
        const el = c.target instanceof Element ? c.target : c.target.parentElement;
        const region = el?.closest("[aria-live], [role=status], [role=alert]");
        if (!region || el?.closest("[aria-hidden=true]")) continue;
        if (c.type === "characterData") w.said.push(region.textContent ?? "");
        for (const n of c.addedNodes) if (!(n instanceof Element && n.closest("[aria-hidden=true]"))) w.said.push(n.textContent ?? "");
      }
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  const said = async () => (await asha.evaluate(() => (window as unknown as { said: string[] }).said)).filter(Boolean);

  await joinJam(ravi, jam.code);
  await expect(asha.getByText(`Here now: sr_${id}`)).toBeVisible({ timeout: 15_000 });
  await ravi.getByPlaceholder("Write the next line…").pressSequentially("नानी गुनगुनाती हैं", { delay: 120 });
  await expect(asha.getByText("नानी गुनगुनाती हैं")).toBeVisible({ timeout: 10_000 });
  expect(await said()).toEqual([`sr_${id} is writing`]);

  await ravi.getByRole("button", { name: "Add line" }).click();
  await expect(poem.locator("p[lang=hi]").nth(1)).toContainText("नानी गुनगुनाती हैं", { timeout: 15_000 });
  await expect.poll(async () => (await said()).filter((t) => t.includes("नानी"))).toHaveLength(1);

  await ravi.goto(`/u/sa_${id}`);
  await ravi.getByRole("button", { name: "Message" }).click();
  await ravi.waitForURL(/\/messages\/[0-9a-f-]{36}$/);
  await expect(ravi.getByTestId("chat-messages")).toHaveAttribute("aria-live", "polite");

  await ravi.goto("/jams");
  await ravi.getByLabel("Have an invite code?").fill("ZZZZZZ");
  await ravi.getByRole("button", { name: "Join", exact: true }).click();
  await expect(ravi.locator("[role=alert]").filter({ hasText: /\w/ }).first()).toBeVisible();
});

test("nothing moves when the device asks for less motion", async ({ browser }) => {
  const { page } = await signUpPoet(browser, `mo_${newId()}`);
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 1).length);
  await page.route("**/api/feed", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/feed");
    await page.getByRole("button", { name: "Refresh feed" }).click();
    await expect(page.getByText("Refreshing…")).toBeVisible();
    if (reducedMotion === "reduce") expect(await moving()).toBe(0);
    else expect(await moving()).toBeGreaterThan(0);
  }
});
