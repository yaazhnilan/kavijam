import { readFile } from "node:fs/promises";
import { linkFromEmail } from "./helpers";
import { admin, expect, finishPoem, missingPage, must, newAccount, newId, note, test } from "./poets";

test.describe.configure({ mode: "parallel" });

test("two different passwords make no account, and the person is told why", async ({ page }) => {
  const email = `differ_${newId()}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-long-password");
  await page.getByLabel("Confirm password").fill("another-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(note(page, "The two passwords don't match")).toBeVisible();

  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-long-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(note(page, "Wrong email or password")).toBeVisible();
});

test("signing in before confirming the email doesn't work, and the email can be sent again", async ({ page }) => {
  const email = `early_${newId()}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-long-password");
  await page.getByLabel("Confirm password").fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const first = await linkFromEmail(email, /confirm/i);

  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-long-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(`Please confirm ${email} before signing in.`)).toBeVisible();

  // The local mail server refuses a second email to the same person within a second.
  await expect(async () => {
    await page.getByRole("button", { name: "Send the email again" }).click();
    await expect(note(page, "We sent another email")).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await expect.poll(() => linkFromEmail(email, /confirm/i)).not.toBe(first);
  await page.goto(await linkFromEmail(email, /confirm/i));
  await expect(page).toHaveURL(/\/welcome/);
});

test("asking for a password reset says the same for known and unknown addresses", async ({ page }) => {
  const known = (await newAccount("known")).email;
  const unknown = `unknown_${newId()}@example.test`;
  const answers: string[] = [];
  for (const email of [known, unknown]) {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    answers.push((await page.getByRole("main").innerText()).replace(email, "EMAIL"));
  }
  expect(answers[0]).toContain("If an account exists for EMAIL");
  expect(answers[1]).toBe(answers[0]);
});

test("a shared poem opens after signing in", async ({ poet, page }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await finishPoem([asha, ravi], { title: `Shared ${newId()}`, line: "someone left the porch light on" });

  await page.goto(`/jams/${jam}`);
  await expect(page.getByRole("heading", { name: /Write poems together/ })).toBeVisible();
  await expect(page.getByText("someone left the porch light on")).toBeHidden();
  await page.getByLabel("Email").fill(ravi.email);
  await page.getByLabel("Password").fill(ravi.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`/jams/${jam}`);
  await expect(page.getByText("someone left the porch light on")).toBeVisible();
});

for (const next of ["https://elsewhere.test/", "//elsewhere.test/", "/\\elsewhere.test/", "/a/..//elsewhere.test/"]) {
  test(`a sign-in link that points to ${next} ends on the feed`, async ({ poet, page }) => {
    const asha = await poet("asha");
    for (const p of [page, asha.page]) await p.context().route("**://elsewhere.test/**", (route) => route.fulfill({ body: "another website" }));

    // Signing in through the link
    await page.goto(`/?next=${encodeURIComponent(next)}`);
    await page.getByLabel("Email").fill(asha.email);
    await page.getByLabel("Password").fill(asha.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL("/feed");

    // Opening it when already signed in
    await asha.page.goto(`/?next=${encodeURIComponent(next)}`);
    await expect(asha.page).toHaveURL("/feed");
  });
}

for (const provider of ["Google", "Apple"]) {
  test(`${provider} sign-in says to use email when it isn't switched on`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: `Continue with ${provider}` }).click();
    await expect(note(page, `${provider} sign-in isn't set up yet. Use email instead.`)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  });
}

test("visitors can read the public pages and nothing else", async ({ page }) => {
  for (const [path, heading] of [["/signup", "Create your account"], ["/forgot-password", "Reset your password"], ["/privacy", /privacy/i], ["/terms", /terms/i], ["/offline", "You're offline"]] as const) {
    await page.goto(path);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
  for (const path of ["/jams", "/jams/new", "/messages", "/notifications", "/settings", "/circles", "/search", "/rewards", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`/?next=${encodeURIComponent(path)}`);
  }
});

test("a new person must pick a free pen name and take the pledge before anything else", async ({ poet, page }) => {
  const asha = await poet("asha");
  const account = await newAccount("nila");
  await page.goto("/");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/welcome");
  await page.goto("/jams/new");
  await expect(page).toHaveURL("/welcome");

  // A pen name with a space doesn't get past the first step
  await page.getByLabel("Pen name").fill("two words");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByLabel("Pen name")).toBeVisible();

  const finish = async (pen: string) => {
    await page.getByLabel("Pen name").fill(pen);
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("I am 13 years or older.").check();
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    // Without the pledge the form stays where it is
    await page.getByRole("button", { name: "Start writing" }).click();
    await expect(page).toHaveURL(/\/welcome/);
    await page.getByLabel("I take the Kavijam pledge.").check();
    await page.getByRole("button", { name: "Start writing" }).click();
  };
  await finish(asha.pen);
  await expect(note(page, "That pen name is taken")).toBeVisible();
  await page.goto("/welcome");
  await finish(account.pen);
  await expect(page).toHaveURL("/feed");
});

test("a poet can download their data, and a visitor can't", async ({ poet, request }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await finishPoem([asha, ravi], { title: "Data", line: "my own first line", ending: "his line, not mine" });
  await asha.page.goto("/settings");
  const [file] = await Promise.all([asha.page.waitForEvent("download"), asha.page.getByRole("link", { name: "Download my data" }).click()]);
  expect(file.suggestedFilename()).toBe("kavijam-data.json");
  const text = await readFile(await file.path(), "utf8");
  const data = JSON.parse(text);
  expect(data.profile.pen_name).toBe(asha.pen);
  expect(data.lines_written.map((l: { body: string }) => l.body)).toEqual(["my own first line"]);
  expect(text).not.toContain("his line, not mine");

  const signedOut = await request.get("/api/export", { maxRedirects: 0 });
  expect(signedOut.status()).not.toBe(200);
});

test("deleting an account needs the pen name, and keeps the poem whole", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await finishPoem([asha, ravi], { title: `Kept ${newId()}`, line: "I was here once" });
  const { page } = asha;
  await page.goto("/settings");
  await page.getByText("Delete my account").click();
  await page.getByLabel(/Type your pen name/).fill("someone_else");
  await page.getByRole("button", { name: "Delete account forever" }).click();
  await expect(note(page, "Type your pen name exactly to confirm")).toBeVisible();

  await page.goto("/settings");
  await page.getByText("Delete my account").click();
  await page.getByLabel(/Type your pen name/).fill(asha.pen);
  await page.getByRole("button", { name: "Delete account forever" }).click();
  await expect(note(page, "Your account was deleted")).toBeVisible();
  await page.goto("/feed");
  await expect(page).toHaveURL("/?next=%2Ffeed");

  await ravi.page.goto(`/jams/${jam}`);
  await expect(ravi.page.getByRole("listitem").filter({ hasText: "I was here once" })).toContainText("by former poet");
  await ravi.page.goto(`/u/${asha.pen}`);
  await expect(missingPage(ravi.page)).toBeVisible();
  expect(await must(admin.from("profiles").select("id").eq("id", asha.id))).toEqual([]);
});

test("signing out ends the visit", async ({ poet }) => {
  const { page } = await poet("asha");
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/feed");
  await expect(page).toHaveURL("/?next=%2Ffeed");
});
