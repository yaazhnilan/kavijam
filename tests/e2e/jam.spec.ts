import { expect, test, type Browser } from "@playwright/test";

async function guest(browser: Browser, pen: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Play as a guest" }).click();
  await page.waitForURL(/\/welcome/);
  await page.getByLabel("Pen name").fill(pen);
  await page.getByLabel("I am 13 years or older.").check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Start writing" }).click();
  await page.waitForURL(/\/feed/);
  return page;
}

test("two guests write a haiku together and it reaches the feed", async ({ browser }) => {
  const id = Date.now().toString(36).slice(-6);
  const meera = await guest(browser, `meera_${id}`);
  const arun = await guest(browser, `arun_${id}`);

  // Meera starts a haiku with the first line
  await meera.goto("/jams/new");
  await meera.getByLabel("Title (optional)").fill(`Monsoon ${id}`);
  await meera.getByPlaceholder("Open the poem…").fill("monsoon on the roof");
  await expect(meera.getByText("5 / 5 syllables")).toBeVisible();
  await meera.getByRole("button", { name: "Start the jam" }).click();
  await meera.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  await expect(meera.getByText("You wrote the last line")).toBeVisible();
  const code = (await meera.getByLabel("Invite code").textContent())!.trim();

  // Arun joins with the invite code and writes line two
  await arun.goto("/jams");
  await arun.getByLabel("Have an invite code?").fill(code);
  await arun.getByRole("button", { name: "Join", exact: true }).click();
  await arun.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  await arun.getByPlaceholder("Write the next line…").fill("my grandmother hums along");
  await arun.getByRole("button", { name: "Add line" }).click();
  await expect(arun.getByText("You wrote the last line")).toBeVisible();

  // Meera's page updates live and she finishes the poem
  await expect(meera.getByText("my grandmother hums along")).toBeVisible({ timeout: 15_000 });
  await meera.getByPlaceholder("Write the next line…").fill("the old songs return");
  await meera.getByRole("button", { name: "Add line" }).click();
  await expect(meera.getByRole("button", { name: /Like/ })).toBeVisible();

  // It's published in the feed, crediting both poets
  await arun.goto("/feed");
  const card = arun.getByTestId("poem-card").filter({ hasText: `Monsoon ${id}` });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: `meera_${id}` }).first()).toBeVisible();
  await expect(card.getByRole("link", { name: `arun_${id}` })).toBeVisible();

  // Arun likes it
  await card.getByRole("button", { name: "Like" }).click();
  await expect(arun.getByTestId("poem-card").filter({ hasText: `Monsoon ${id}` }).getByRole("button", { name: "Unlike" })).toBeVisible();

  // Guest profile shows the poem and stats
  await arun.goto(`/u/arun_${id}`);
  await expect(arun.getByText(`Monsoon ${id}`)).toBeVisible();
  await expect(arun.getByText("guest", { exact: false }).first()).toBeVisible();
});

test("signed-out visitors are sent to the landing page", async ({ page }) => {
  await page.goto("/feed");
  await expect(page).toHaveURL(/\/\?next=%2Ffeed/);
  await expect(page.getByRole("heading", { name: /Write poems together/ })).toBeVisible();
});
