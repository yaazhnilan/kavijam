import { expect, test } from "@playwright/test";
import { linkFromEmail, signUpPoet } from "./helpers";

test("two poets sign up, write a quick jam together, and it reaches the feed", async ({ browser }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: meera } = await signUpPoet(browser, `meera_${id}`);
  const { page: arun } = await signUpPoet(browser, `arun_${id}`);

  // Meera starts a quick jam with the first line
  await meera.goto("/jams/new");
  await meera.getByLabel("Title (optional)").fill(`Monsoon ${id}`);
  await meera.getByPlaceholder("Open the poem…").fill("monsoon on the roof");
  await expect(meera.getByText("4 / 17 words")).toBeVisible();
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

  // Arun follows Meera and sends her a message
  await arun.goto(`/u/meera_${id}`);
  await expect(arun.getByText(`Monsoon ${id}`)).toBeVisible();
  await arun.getByRole("button", { name: "Follow" }).click();
  await expect(arun.getByRole("button", { name: "Following" })).toBeVisible();
  await arun.getByRole("button", { name: "Message" }).click();
  await arun.waitForURL(/\/messages\/[0-9a-f-]{36}$/);
  await arun.getByRole("textbox", { name: "Message" }).fill("Loved writing with you!");
  await arun.getByRole("button", { name: "Send" }).click();
  await expect(arun.getByTestId("chat-messages").getByText("Loved writing with you!")).toBeVisible();

  // Meera doesn't follow Arun, so it arrives as a request
  await meera.goto("/messages?tab=requests");
  await meera.getByRole("link", { name: /Loved writing with you!/ }).click();
  await meera.getByRole("button", { name: "Accept" }).click();
  await meera.getByRole("textbox", { name: "Message" }).fill("Me too. Tanka next?");
  await meera.getByRole("button", { name: "Send" }).click();
  await expect(arun.getByTestId("chat-messages").getByText("Me too. Tanka next?")).toBeVisible({ timeout: 15_000 });
});

test("a poet can reset a forgotten password", async ({ browser, page }) => {
  const pen = `reset_${Date.now().toString(36).slice(-6)}`;
  const { email } = await signUpPoet(browser, pen);

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.goto(await linkFromEmail(email, /reset/i));
  await page.waitForURL(/\/reset-password/);
  await page.getByLabel("New password", { exact: true }).fill("another-password");
  await page.getByLabel("Confirm new password").fill("another-password");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL(/\/feed/);

  await page.context().clearCookies();
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("another-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/feed/);
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("nobody@example.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong email or password")).toBeVisible();
});

test("signed-out visitors are sent to the landing page", async ({ page }) => {
  await page.goto("/feed");
  await expect(page).toHaveURL(/\/\?next=%2Ffeed/);
  await expect(page.getByRole("heading", { name: /Write poems together/ })).toBeVisible();
});

test("a poem finished elsewhere slides into an open feed without reloading", async ({ browser }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: meera } = await signUpPoet(browser, `mira_${id}`);
  const { page: arun } = await signUpPoet(browser, `aru_${id}`);

  await meera.goto("/jams/new");
  await meera.getByText("Free verse").click();
  await meera.getByRole("spinbutton", { name: "Number of lines" }).fill("2");
  await meera.getByLabel("Title (optional)").fill(`Live ${id}`);
  await meera.getByPlaceholder("Open the poem…").fill("the kettle starts to sing");
  await meera.getByRole("button", { name: "Start the jam" }).click();
  await meera.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const code = (await meera.getByLabel("Invite code").textContent())!.trim();

  // Meera opens her feed and waits there
  await meera.goto("/feed");
  await expect(meera.getByRole("button", { name: "Refresh feed" })).toBeVisible();
  await meera.waitForTimeout(1500); // let the live connection settle

  // Arun finishes the poem on his own phone
  await arun.goto("/jams");
  await arun.getByLabel("Have an invite code?").fill(code);
  await arun.getByRole("button", { name: "Join", exact: true }).click();
  await arun.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  await arun.getByPlaceholder("Write the next line…").fill("and the whole house listens");
  await arun.getByRole("button", { name: "Add line" }).click();

  // It appears in Meera's feed by itself
  const card = meera.getByTestId("poem-card").filter({ hasText: `Live ${id}` });
  await expect(card).toBeVisible({ timeout: 30_000 });

  // Likes are instant and survive a reload
  await card.getByRole("button", { name: "Like" }).click();
  await expect(card.getByRole("button", { name: "Unlike" })).toBeVisible();
  await meera.waitForTimeout(500);
  await meera.reload();
  await expect(meera.getByTestId("poem-card").filter({ hasText: `Live ${id}` }).getByRole("button", { name: "Unlike" })).toBeVisible();
});

test("readers find a poem by search and talk about it in comments, live", async ({ browser }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: meera } = await signUpPoet(browser, `mee_${id}`);
  const { page: arun } = await signUpPoet(browser, `arn_${id}`);

  await meera.goto("/jams/new");
  await meera.getByText("Free verse").click();
  await meera.getByRole("spinbutton", { name: "Number of lines" }).fill("2");
  await meera.getByLabel("Title (optional)").fill(`Tide ${id}`);
  await meera.getByPlaceholder("Open the poem…").fill("the tide forgets our names");
  await meera.getByRole("button", { name: "Start the jam" }).click();
  await meera.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const code = (await meera.getByLabel("Invite code").textContent())!.trim();
  const jamUrl = meera.url();

  await arun.goto("/jams");
  await arun.getByLabel("Have an invite code?").fill(code);
  await arun.getByRole("button", { name: "Join", exact: true }).click();
  await arun.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  await arun.getByPlaceholder("Write the next line…").fill("but the shells remember");
  await arun.getByRole("button", { name: "Add line" }).click();
  await expect(arun.getByLabel("Add a comment")).toBeVisible();

  // Meera searches for Arun and for the poem
  await meera.goto("/search");
  await meera.getByRole("searchbox").fill(`arn_${id}`);
  await meera.getByRole("button", { name: "Search" }).click();
  await expect(meera.getByRole("link", { name: new RegExp(`arn_${id}`) })).toBeVisible();
  await meera.getByRole("tab", { name: "Poems" }).click();
  await meera.waitForURL(/tab=poems/);
  await meera.getByRole("searchbox").fill(`Tide ${id}`);
  await meera.getByRole("button", { name: "Search" }).click();
  await expect(meera.getByTestId("poem-card").filter({ hasText: "the tide forgets our names" })).toBeVisible();

  // Meera opens it and comments; Arun sees it arrive without reloading
  await meera.goto(jamUrl);
  await meera.waitForTimeout(1000);
  await arun.waitForTimeout(500);
  await meera.getByLabel("Add a comment").fill("the shells line gives me chills");
  await meera.getByRole("button", { name: "Post" }).click();
  await expect(meera.getByText("the shells line gives me chills")).toBeVisible();
  await expect(arun.getByText("the shells line gives me chills")).toBeVisible({ timeout: 15_000 });
});

test("poets see each other's line as it's being typed", async ({ browser }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: meera } = await signUpPoet(browser, `mt_${id}`);
  const { page: arun } = await signUpPoet(browser, `at_${id}`);

  await meera.goto("/jams/new");
  await meera.getByPlaceholder("Open the poem…").fill("monsoon on the roof");
  await meera.getByRole("button", { name: "Start the jam" }).click();
  await meera.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const code = (await meera.getByLabel("Invite code").textContent())!.trim();

  await arun.goto("/jams");
  await arun.getByLabel("Have an invite code?").fill(code);
  await arun.getByRole("button", { name: "Join", exact: true }).click();
  await arun.waitForURL(/\/jams\/[0-9a-f-]{36}$/);

  // Both have the jam open
  await expect(meera.getByText(`Here now: at_${id}`)).toBeVisible({ timeout: 15_000 });

  await arun.getByPlaceholder("Write the next line…").pressSequentially("my grandmother hums", { delay: 30 });
  await expect(meera.getByText(`at_${id} is writing…`)).toBeVisible({ timeout: 10_000 });
  await expect(meera.getByText("my grandmother hums")).toBeVisible();

  // Clearing the draft removes it
  await arun.getByPlaceholder("Write the next line…").fill("");
  await expect(meera.getByText(`at_${id} is writing…`)).toBeHidden({ timeout: 10_000 });
});
