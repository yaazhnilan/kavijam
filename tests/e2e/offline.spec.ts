import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signUpPoet } from "./helpers";

test.describe.configure({ mode: "parallel" });

const newId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");
const box = (page: Page) => page.getByPlaceholder("Write the next line…");
const add = (page: Page) => page.getByRole("button", { name: "Add line" }).click();
const waiting = (page: Page) => page.getByText("Waiting to send");
const poem = (page: Page) => page.getByTestId("poem-card");

/** Signs up some poets. The first starts a jam and the others join it. */
async function jamWith(browser: Parameters<typeof signUpPoet>[0], ...names: string[]) {
  const id = newId();
  const pages = (await Promise.all(names.map((n) => signUpPoet(browser, `${n}_${id}`)))).map((p) => p.page);
  const [host, ...guests] = pages;
  await host.goto("/jams/new");
  await host.getByText("Free verse").click();
  await host.getByRole("spinbutton", { name: "Number of lines" }).fill("6");
  await host.getByPlaceholder("Open the poem…").fill("rain on the roof");
  await host.getByRole("button", { name: "Start the jam" }).click();
  await host.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const code = (await host.getByLabel("Invite code").textContent())!.trim();
  await Promise.all(guests.map(async (page) => {
    await page.goto("/jams");
    await page.getByLabel("Have an invite code?").fill(code);
    await page.getByRole("button", { name: "Join", exact: true }).click();
    await page.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
    await expect(box(page)).toBeVisible();
  }));
  return { pages, url: new URL(host.url()).pathname, id };
}

test("half a line survives a reload, and is gone after signing out", async ({ browser }) => {
  const { pages: [, ravi], url, id } = await jamWith(browser, "ha", "hr");
  await box(ravi).fill("my grandmother h");
  await ravi.reload();
  await expect(box(ravi)).toHaveValue("my grandmother h");

  await ravi.goto("/settings");
  await ravi.getByRole("button", { name: "Sign out" }).click();
  await ravi.waitForURL((u) => u.pathname === "/");
  expect(await ravi.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kavijam-line")))).toEqual([]);
  await ravi.getByLabel("Email").fill(`hr_${id}@example.test`);
  await ravi.getByLabel("Password").fill("a-long-password");
  await ravi.getByRole("button", { name: "Sign in" }).click();
  await ravi.waitForURL(/\/feed/);
  await ravi.goto(url);
  await expect(box(ravi)).toHaveValue("");
});

test("a line added offline waits, can be changed or thrown away, and goes once when the connection is back", async ({ browser }) => {
  const { pages: [asha, ravi] } = await jamWith(browser, "oa", "or");
  await ravi.context().setOffline(true);
  await box(ravi).fill("my grandmother hums");
  await add(ravi);
  await expect(waiting(ravi)).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await ravi.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    expect((await new AxeBuilder({ page: ravi }).setLegacyMode().withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
  }

  await ravi.getByRole("button", { name: "Discard" }).click();
  await expect(box(ravi)).toHaveValue("");
  await box(ravi).fill("my grandmother hums");
  await add(ravi);
  await ravi.getByRole("button", { name: "Edit" }).click();
  await expect(box(ravi)).toHaveValue("my grandmother hums");
  await box(ravi).fill("my grandmother sings");
  await add(ravi);
  await expect(waiting(ravi)).toBeVisible();

  await ravi.context().setOffline(false);
  await expect(waiting(ravi)).toBeHidden({ timeout: 20_000 });
  await expect(ravi.getByText("You wrote the last line")).toBeVisible();
  await expect(poem(asha).getByText("my grandmother sings")).toHaveCount(1, { timeout: 15_000 });
});

test("a line whose answer got lost is sent again when the app opens, and added once", async ({ browser }) => {
  const { pages: [, ravi], url } = await jamWith(browser, "la", "lr");
  // The server gets the line, but the reply never arrives.
  await ravi.route("**/jams/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    await route.abort("connectionreset");
  });
  await box(ravi).fill("steam on the glass");
  await add(ravi);
  await expect(waiting(ravi)).toBeVisible();
  const kept = () => ravi.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kavijam-line")).length);
  expect(await kept()).toBe(1);

  await ravi.unrouteAll({ behavior: "ignoreErrors" });
  await ravi.goto("/feed");
  await expect.poll(kept, { timeout: 20_000 }).toBe(0);
  await expect(ravi.getByText("Your line wasn't added")).toHaveCount(0);
  await ravi.goto(url);
  await expect(poem(ravi).getByText("steam on the glass")).toHaveCount(1);
  await expect(ravi.getByText("You wrote the last line")).toBeVisible();
});

test("when someone else wrote first, the poet sees that line above their own words", async ({ browser }) => {
  const { pages: [, ravi, lila], url } = await jamWith(browser, "fa", "fr", "fl");
  await ravi.context().setOffline(true);
  await box(ravi).fill("the kettle sings");
  await add(ravi);
  await expect(waiting(ravi)).toBeVisible();
  await box(lila).fill("smoke from the hills");
  await add(lila);
  await expect(lila.getByText("You wrote the last line")).toBeVisible();

  await ravi.context().setOffline(false);
  await expect(ravi.getByText("Someone else wrote this line first")).toBeVisible({ timeout: 20_000 });
  await expect(box(ravi)).toHaveValue("the kettle sings");
  const theirs = poem(ravi).getByText("smoke from the hills");
  await expect(theirs).toBeVisible();
  expect((await theirs.boundingBox())!.y).toBeLessThan((await box(ravi).boundingBox())!.y);
  await expect(poem(ravi).getByText("the kettle sings")).toHaveCount(0);

  // The words fit the next line too.
  await add(ravi);
  await expect(poem(ravi).getByText("the kettle sings")).toBeVisible();
  await lila.goto(url);
  await expect(poem(lila).getByText("the kettle sings")).toHaveCount(1);
});

test("a refused line shows its reason and words away from the jam too", async ({ browser }) => {
  const { pages: [, ravi, lila], url } = await jamWith(browser, "ra", "rr", "rl");
  await ravi.route("**/jams/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await box(ravi).fill("the kettle sings");
  await add(ravi);
  await expect(waiting(ravi)).toBeVisible();
  await box(lila).fill("smoke from the hills");
  await add(lila);
  await expect(lila.getByText("You wrote the last line")).toBeVisible();

  await ravi.goto("/circles");
  const note = ravi.getByRole("region", { name: "A line that wasn't added" });
  await expect(note).toContainText("Someone else wrote this line first", { timeout: 20_000 });
  await expect(note).toContainText("the kettle sings");
  await expect(note.getByRole("link", { name: "See the poem" })).toHaveAttribute("href", url);
  await note.getByRole("button", { name: "Discard" }).click();
  await expect(note).toBeHidden();
});

test("a line with too many words says so instead of waiting", async ({ browser }) => {
  const { page } = await signUpPoet(browser, `wa_${newId()}`);
  await page.goto("/jams/new");
  await page.getByRole("button", { name: "Start the jam" }).click();
  await page.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const first = page.getByPlaceholder("Write the first line…");
  const words = Array.from({ length: 18 }, (_, i) => `w${i}`).join(" ");
  await first.fill(words);
  await add(page);
  await expect(page.getByText("can have at most 17 words")).toBeVisible();
  await expect(first).toHaveValue(words);
  await expect(waiting(page)).toHaveCount(0);
});
