import { expect, type Browser, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** Waits for the newest email to this address in the local Mailpit inbox and returns its first link. */
export async function linkFromEmail(email: string, subject: RegExp): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string; Subject: string }[] };
    const hit = messages.find((m) => subject.test(m.Subject));
    if (hit) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${hit.ID}`)).json()) as { Text: string; HTML: string };
      const url = (msg.HTML || msg.Text).match(/https?:\/\/[^\s"'<>]+/)?.[0];
      if (url) return url.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No "${subject}" email for ${email}`);
}

/** Signs up with email, confirms it from the inbox, and picks a pen name. */
export async function signUpPoet(browser: Browser, pen: string): Promise<{ page: Page; email: string }> {
  const email = `${pen}@example.test`;
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-long-password");
  await page.getByLabel("Confirm password").fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.goto(await linkFromEmail(email, /confirm/i));
  await page.waitForURL(/\/welcome/);
  await page.getByLabel("Pen name").fill(pen);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("I take the Kavijam pledge.").check();
  await page.getByLabel("I am 13 years or older.").check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Start writing" }).click();
  await page.waitForURL(/\/feed/);
  return { page, email };
}
