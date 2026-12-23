import type { Page } from "@playwright/test";
import { addLine, expect, finishPoem, follow, joinCircle, must, newId, poemCard, startCircle, startJam, joinJam, test } from "./poets";

test.describe.configure({ mode: "parallel" });

test("Following shows poems by people I follow, but not from a circle I'm not in", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const id = newId();
  await follow(lila, asha);
  await finishPoem([asha, ravi], { title: `Open ${id}` });
  const circle = await startCircle(asha, `Owls ${id}`);
  await joinCircle(ravi, circle.code);
  await finishPoem([asha, ravi], { title: `Hidden ${id}`, circle: circle.id });

  const { page } = lila;
  await page.goto("/feed");
  await page.getByRole("link", { name: "Following", exact: true }).click();
  await expect(poemCard(page, `Open ${id}`)).toBeVisible();
  await expect(poemCard(page, `Hidden ${id}`)).toHaveCount(0);
  await expect(page.getByTestId("poem-card")).toHaveCount(1);

  // Ravi is in the circle, so he sees both once he follows Asha
  await follow(ravi, asha);
  await ravi.page.goto("/feed?tab=following");
  await expect(poemCard(ravi.page, `Hidden ${id}`)).toBeVisible();
});

test("older poems load as the reader scrolls, and a new one waits behind a button", async ({ poet }) => {
  test.slow(); // makes 14 poems first
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const id = newId();
  await follow(lila, asha);
  for (let i = 1; i <= 13; i++) await finishPoem([asha, ravi], { title: `Page ${id} ${i}.` });

  const { page } = lila;
  await page.goto("/feed?tab=following");
  await expect(poemCard(page, `Page ${id} 13.`)).toBeVisible();
  await poemCard(page, `Page ${id} 2.`).scrollIntoViewIfNeeded();
  await expect(poemCard(page, `Page ${id} 1.`)).toBeAttached();
  await expect(page.getByText("You've reached the first poems.")).toBeAttached();

  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(120);
  await finishPoem([asha, ravi], { title: `Late ${id}` });
  const pill = page.getByRole("button", { name: "1 new poem" });
  await expect(pill).toBeVisible({ timeout: 30_000 });
  await expect(poemCard(page, `Late ${id}`)).toHaveCount(0);
  await pill.click();
  await expect(poemCard(page, `Late ${id}`)).toBeInViewport();
});

test("going offline keeps the poems on screen and says so", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await follow(ravi, asha);
  const title = `Kept ${newId()}`;
  await finishPoem([asha, ravi], { title });
  const { page } = ravi;
  await page.goto("/feed?tab=following");
  await expect(poemCard(page, title)).toBeVisible();
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Refresh feed" }).click();
  await expect(page.getByText("Offline. Showing what you have.")).toBeVisible();
  await expect(poemCard(page, title)).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByText("Offline. Showing what you have.")).toBeHidden({ timeout: 15_000 });
});

test("the arrow keys move through swipe view", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const id = newId();
  await follow(ravi, asha);
  await finishPoem([asha, ravi], { title: `First ${id}` });
  await finishPoem([asha, ravi], { title: `Second ${id}` });
  const { page } = ravi;
  await page.goto("/feed?tab=following&view=swipe");
  await expect(poemCard(page, `Second ${id}`)).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Poem 2 of 2")).toBeVisible();
  await expect(poemCard(page, `First ${id}`)).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText("Poem 1 of 2")).toBeVisible();
});

test("a double tap loves a poem once, and the heart takes it back", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const jam = await finishPoem([asha, ravi], { title: "Love", line: "tap tap" });
  const { page } = lila;
  const likes = async () => (await must(lila.db.from("jams").select("like_count").eq("id", jam).single())).like_count;
  await page.goto(`/jams/${jam}`);
  await page.getByText("tap tap").dblclick();
  await expect(page.getByRole("button", { name: "Unlike 1" })).toBeVisible();
  await expect.poll(likes).toBe(1);
  await page.reload();
  await page.getByText("tap tap").dblclick();
  await expect(page.locator(".heart-burst")).toBeAttached();
  await expect(page.getByRole("button", { name: "Unlike 1" })).toBeVisible();
  expect(await likes()).toBe(1);

  await page.getByRole("button", { name: "Unlike 1" }).click();
  await expect(page.getByRole("button", { name: "Like 0" })).toBeVisible();
  await expect.poll(likes).toBe(0);
});

test("saved and loved poems show on my own profile and on nobody else's", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const title = `Saved ${newId()}`;
  const jam = await finishPoem([asha, ravi], { title });
  const { page } = lila;
  await page.goto(`/jams/${jam}`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unsave" })).toBeVisible();
  await expect.poll(async () => (await must(lila.db.from("saves").select("jam_id"))).length).toBe(1);
  await page.goto(`/u/${lila.pen}`);
  const tabs = (p: Page) => p.getByRole("navigation", { name: "Poems on this profile" }).getByRole("link");
  await expect(tabs(page)).toHaveText(["poems", "In progress", "saved", "liked"]);
  await tabs(page).filter({ hasText: "saved" }).click();
  await expect(poemCard(page, title)).toBeVisible();

  await asha.page.goto(`/u/${lila.pen}`);
  await expect(tabs(asha.page)).toHaveText(["poems", "In progress"]);
  await asha.page.goto(`/u/${lila.pen}?tab=saved`);
  await expect(asha.page.getByText("Nothing here yet.")).toBeVisible();
});

test("a reader can change how a poem felt, and take it back", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const jam = await finishPoem([asha, ravi], { title: "Moods" });
  await must(ravi.db.from("mood_votes").insert({ jam_id: jam, user_id: ravi.id, mood: "calm" }).select("mood"));
  const { page } = lila;
  await page.goto(`/jams/${jam}`);
  const felt = page.getByRole("figure", { name: "What readers felt" });
  await page.getByRole("button", { name: "Calm" }).click();
  await expect(felt.getByRole("listitem")).toHaveText(["Calm100%"]);
  await page.getByRole("button", { name: "Joy" }).click();
  await expect(felt.getByRole("listitem")).toHaveText([/50%/, /50%/]);
  await expect(page.getByRole("button", { name: "Calm" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Joy" })).toBeEnabled();
  await expect.poll(async () => (await must(lila.db.from("mood_votes").select("mood").eq("jam_id", jam))).map((v) => v.mood)).toEqual(["joy"]);
  await page.getByRole("button", { name: "Joy" }).click();
  await expect(felt.getByRole("listitem")).toHaveText(["Calm100%"]);
  await expect.poll(async () => (await must(lila.db.from("mood_votes").select("mood").eq("jam_id", jam))).length).toBe(0);
});

test("search finds a word in any script, by language, and takes % literally", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const id = newId();
  await finishPoem([asha, ravi], { title: `Mazhai ${id}`, line: `மழை ${id}`, language: "mixed" });
  await finishPoem([asha, ravi], { title: `Sure ${id}`, line: `100% rain ${id}` });
  const { page } = lila;
  const search = async (q: string, lang = "") => {
    await page.goto("/search?tab=poems");
    await page.getByRole("searchbox").fill(q);
    await page.getByLabel("Language").selectOption(lang);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/[?&]q=./);
  };
  await search(`மழை ${id}`);
  await expect(page.getByTestId("poem-card")).toHaveCount(1);
  await expect(poemCard(page, `Mazhai ${id}`)).toBeVisible();
  await search(`மழை ${id}`, "en");
  await expect(page.getByText(`No poems match “மழை ${id}”.`)).toBeVisible();
  await search(`100% rain ${id}`);
  await expect(poemCard(page, `Sure ${id}`)).toBeVisible();
  await search(`1%${id}`);
  await expect(page.getByText(`No poems match “1%${id}”.`)).toBeVisible();
  await search("a");
  await expect(page.getByText("Type at least 2 letters.")).toBeVisible();
});

test("without a share sheet, sharing copies the link and says so", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha", { context: { permissions: ["clipboard-read", "clipboard-write"] } }), await poet("ravi")];
  const jam = await finishPoem([asha, ravi], { title: "Share" });
  const { page } = asha;
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", { value: undefined, configurable: true });
    Object.defineProperty(Navigator.prototype, "canShare", { value: undefined, configurable: true });
  });
  await page.goto(`/jams/${jam}`);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("only finished poems outside circles have a picture", async ({ poet, request }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const picture = (jam: string) => request.get(`/api/poems/${jam}/image`).then((r) => r.status());
  const open = await startJam(asha, { title: "Unfinished", lines: 2 });
  expect(await picture(open)).toBe(404);
  const circle = await startCircle(asha, `Pictures ${newId()}`);
  await joinCircle(ravi, circle.code);
  const hidden = await finishPoem([asha, ravi], { title: "In a circle", circle: circle.id });
  expect(await picture(hidden)).toBe(404);
  await asha.page.goto(`/jams/${hidden}`);
  await expect(asha.page.getByRole("button", { name: /^Like/ })).toBeVisible();
  await expect(asha.page.getByRole("link", { name: "Save as image" })).toBeHidden();
  await expect(asha.page.getByRole("link", { name: "Order a print" })).toBeHidden();
  await joinJam(ravi, open);
  await addLine(ravi, open, "until now");
  expect(await picture(open)).toBe(200);
});

test("opening a poem without a connection shows the offline page", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await finishPoem([asha, ravi], { title: "Offline", line: "a line you can't see yet" });
  const { page } = asha;
  await page.goto("/feed");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.goto(`/jams/${jam}`);
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await expect(page.getByText("a line you can't see yet")).toBeHidden();
  await page.context().setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page).toHaveURL("/feed");
  await expect(page.getByRole("button", { name: "Refresh feed" })).toBeVisible();
});

test("the offer to install doesn't come back after Not now", async ({ poet }) => {
  const { page } = await poet("asha");
  // Chrome only offers this to people who use the site, so the test plays the browser's part.
  const offer = () => page.evaluate(() => window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true })));
  const banner = page.getByText("Add Kavijam to your home screen");
  await page.goto("/feed");
  await expect(async () => {
    await offer();
    await expect(banner).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(banner).toBeHidden();

  // On the settings page the offer still works, which shows the browser's event was heard
  await page.goto("/settings");
  await expect(async () => {
    await offer();
    await expect(page.getByRole("button", { name: "Install Kavijam" })).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.goto("/feed");
  await expect(page.getByRole("button", { name: "Refresh feed" })).toBeVisible();
  await page.waitForTimeout(1000); // let the page start listening
  await offer();
  await page.waitForTimeout(500);
  await expect(banner).toBeHidden();
});
