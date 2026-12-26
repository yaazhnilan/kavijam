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
  await expect(card.getByRole("link", { name: `arun_${id}` }).first()).toBeVisible();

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
  await meera.getByRole("navigation", { name: "Search in" }).getByRole("link", { name: "Poems" }).click();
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

  // A visitor sees who's writing, and once they join, the others see them write too, without a reload
  const { page: lila } = await signUpPoet(browser, `lt_${id}`);
  await lila.goto(new URL(meera.url()).pathname);
  await expect(meera.getByText(/Here now:.*lt_/)).toBeVisible({ timeout: 15_000 });
  await arun.getByPlaceholder("Write the next line…").pressSequentially("steam on glass", { delay: 30 });
  await expect(lila.getByText("steam on glass")).toBeVisible({ timeout: 10_000 });
  await lila.getByRole("button", { name: "Join this jam" }).click();
  await lila.getByPlaceholder("Write the next line…").pressSequentially("the kettle sings", { delay: 60 });
  await expect(meera.getByText("the kettle sings")).toBeVisible({ timeout: 10_000 });
});

test("jamming: a photo card, @mentions, quick match, swipe view and a share image", async ({ browser, request }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: ana } = await signUpPoet(browser, `ana_${id}`);
  const { page: kofi } = await signUpPoet(browser, `kofi_${id}`);

  // Ana starts a jam with a photo
  await ana.goto("/jams/new");
  await expect(ana.getByRole("button", { name: "Jam now" })).toBeVisible();
  await ana.getByLabel("Title (optional)").fill(`Dusk ${id}`);
  await ana.getByLabel("Photo for the poem").setInputFiles("tests/e2e/fixtures/dusk.jpg");
  await expect(ana.getByAltText("Chosen photo")).toBeVisible();
  await ana.getByPlaceholder("Open the poem…").fill("the hills fold into blue");
  await ana.getByRole("button", { name: "Start the jam" }).click();
  await ana.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const jamUrl = new URL(ana.url()).pathname;
  await expect(ana.locator(".poem-photo")).toBeVisible();

  // Quick match always lands Kofi in an open jam with a seat for him
  await kofi.goto("/jams");
  await kofi.getByRole("button", { name: "Jam now" }).click();
  await kofi.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  await expect(kofi.getByPlaceholder(/Write the (first|next) line…/)).toBeVisible();

  // Kofi joins Ana's jam and mentions her
  await kofi.goto(jamUrl);
  // Quick match may already have seated him in this very jam
  await expect(kofi.getByRole("button", { name: /Join this jam|Add line/ })).toBeVisible();
  if (await kofi.getByRole("button", { name: "Join this jam" }).isVisible()) await kofi.getByRole("button", { name: "Join this jam" }).click();
  await kofi.getByPlaceholder("Write the next line…").fill(`@ana_${id} hums the last light home`);
  await kofi.getByRole("button", { name: "Add line" }).click();
  await expect(kofi.getByRole("link", { name: `@ana_${id}` })).toBeVisible();

  await ana.goto("/notifications");
  await expect(ana.getByText(`kofi_${id} mentioned you in “Dusk ${id}”`)).toBeVisible();
  await ana.goto(jamUrl);
  await ana.getByPlaceholder("Write the next line…").fill("and the stars take their turn");
  await ana.getByRole("button", { name: "Add line" }).click();
  await expect(ana.getByRole("link", { name: "Save as image" })).toBeVisible();

  // The share picture is a PNG that a CDN may keep
  const jamId = jamUrl.split("/").pop();
  const img = await request.get(`/api/poems/${jamId}/image`);
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/png");
  expect(img.headers()["cache-control"]).toContain("s-maxage");

  // Swipe view shows one poem per screen, newest first
  await kofi.goto("/feed?view=swipe");
  const swipe = kofi.getByTestId("swipe-feed");
  await expect(swipe.getByTestId("poem-card").first()).toContainText(`Dusk ${id}`);
  await expect(kofi.getByRole("link", { name: "List view" })).toBeVisible();
});

test("rewards: a circle with its own jam and chat, a mood, the weekly challenge and karma", async ({ browser }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: ines } = await signUpPoet(browser, `ines_${id}`);
  const { page: yuki } = await signUpPoet(browser, `yuki_${id}`);

  // Ines starts a circle and Yuki joins with its code
  await ines.goto("/circles");
  await ines.getByLabel("Name").fill(`Night owls ${id}`);
  await ines.getByRole("button", { name: "Start the circle" }).click();
  await ines.waitForURL(/\/circles\/[0-9a-f-]{36}$/);
  const circleUrl = new URL(ines.url()).pathname;
  const code = (await ines.getByLabel("Circle code").textContent())!.trim();
  await yuki.goto("/circles");
  await yuki.getByLabel("Have a circle code?").fill(code);
  await yuki.getByRole("button", { name: "Join", exact: true }).click();
  await yuki.waitForURL(circleUrl);

  // They chat live
  await yuki.getByLabel("Message the circle").fill("hello owls");
  await yuki.getByRole("button", { name: "Send" }).click();
  await ines.goto(circleUrl);
  await ines.getByLabel("Message the circle").fill("hoo hoo");
  await ines.getByRole("button", { name: "Send" }).click();
  await expect(yuki.getByTestId("circle-messages").getByText("hoo hoo")).toBeVisible({ timeout: 15_000 });

  // A private circle jam, finished together
  await ines.getByRole("link", { name: "Start a circle jam" }).click();
  await expect(ines.getByText(/Only the circle's poets can see and join it/)).toBeVisible();
  await ines.getByLabel("Title (optional)").fill(`Owl hour ${id}`);
  await ines.getByPlaceholder("Open the poem…").fill("the moon keeps late hours");
  await ines.getByRole("button", { name: "Start the jam" }).click();
  await ines.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const jamUrl = new URL(ines.url()).pathname;
  await expect(ines.getByText(/Circle: Night owls/)).toBeVisible();
  await yuki.goto(jamUrl);
  await yuki.getByRole("button", { name: "Join this jam" }).click();
  await yuki.getByPlaceholder("Write the next line…").fill("so do the owls");
  await yuki.getByRole("button", { name: "Add line" }).click();
  await expect(yuki.getByText("You wrote the last line")).toBeVisible();
  await ines.goto(jamUrl);
  await ines.getByPlaceholder("Write the next line…").fill("and so do we");
  await ines.getByRole("button", { name: "Add line" }).click();
  await expect(ines.getByRole("button", { name: /Like/ })).toBeVisible();

  // Yuki says how it felt
  await yuki.goto(jamUrl);
  await yuki.getByRole("button", { name: "Wonder" }).click();
  await expect(yuki.getByRole("button", { name: "Wonder" })).toHaveAttribute("aria-pressed", "true");
  await expect(yuki.getByLabel("What readers felt")).toContainText("100%");

  // The weekly challenge is on the feed and fills in the new jam's prompt
  await yuki.goto("/feed");
  await yuki.getByRole("link", { name: /This week's challenge/ }).click();
  await yuki.getByRole("link", { name: "Write for this challenge" }).click();
  await expect(yuki.getByText(/For this week's challenge/)).toBeVisible();
  await expect(yuki.getByLabel("Prompt for others (optional)")).not.toHaveValue("");

  // Karma shows on the rewards page (the job runs every 30 seconds)
  await expect(async () => {
    await yuki.goto("/rewards");
    await expect(yuki.getByText("First poem").locator("..")).toContainText("Earned");
  }).toPass({ timeout: 60_000 });
});

test("paid extras: Plus, a print, and the yearly book show their prices and stay safe without payments", async ({ browser, request }) => {
  const id = Date.now().toString(36).slice(-6);
  const { page: sara } = await signUpPoet(browser, `sara_${id}`);
  const { page: omar } = await signUpPoet(browser, `omar_${id}`);

  await sara.goto("/jams/new");
  await sara.getByLabel("Title (optional)").fill(`Harbour ${id}`);
  await sara.getByPlaceholder("Open the poem…").fill("gulls argue over the nets");
  await sara.getByRole("button", { name: "Start the jam" }).click();
  await sara.waitForURL(/\/jams\/[0-9a-f-]{36}$/);
  const jamUrl = new URL(sara.url()).pathname;
  await omar.goto(jamUrl);
  await omar.getByRole("button", { name: "Join this jam" }).click();
  await omar.getByPlaceholder("Write the next line…").fill("the tide keeps its own time");
  await omar.getByRole("button", { name: "Add line" }).click();
  await expect(omar.getByText("You wrote the last line")).toBeVisible();
  await sara.goto(jamUrl);
  await sara.getByPlaceholder("Write the next line…").fill("we walk home salted");
  await sara.getByRole("button", { name: "Add line" }).click();
  await expect(sara.getByRole("button", { name: /Like/ })).toBeVisible();

  // Prints
  await omar.goto(jamUrl);
  await omar.getByRole("link", { name: "Order a print" }).click();
  await expect(omar.getByText("$25.00")).toBeVisible();
  await expect(omar.getByAltText("How the print will look")).toBeVisible();
  const printFile = await request.get(`/api/poems/${jamUrl.split("/").pop()}/image?size=print`);
  expect(printFile.status()).toBe(200);

  // Plus
  await omar.goto("/plus");
  await expect(omar.getByText("$29.99 a year")).toBeVisible();
  await expect(omar.getByRole("button", { name: "Get Plus yearly" })).toBeVisible();

  // Themes are Plus only
  await omar.goto("/settings#extras");
  await expect(omar.getByLabel("Theme")).toBeDisabled();

  // Yearly book preview
  await omar.goto(`/book/${new Date().getFullYear()}`);
  await expect(omar.getByText(/This is a preview/)).toBeVisible();
  await expect(omar.getByText("we walk home salted")).toBeVisible();
});
