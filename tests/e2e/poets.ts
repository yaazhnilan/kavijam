import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { test as base, expect, type BrowserContextOptions, type Page } from "@playwright/test";
import { admin, ANON, URL as SUPABASE_URL } from "../db/helpers";

export { admin, expect };

const PASSWORD = "a-long-password";

export type Person = { id: string; pen: string; email: string; password: string; db: SupabaseClient };
export type Poet = Person & { page: Page };

/** Unwraps a database answer, so a test that couldn't set itself up fails there and says why. */
export async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

export const newId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

/** The database, signed in as this person, with the cookies a browser needs to be them too. */
async function signIn(email: string, password: string) {
  const jar = new Map<string, string>();
  const db = createServerClient(SUPABASE_URL, ANON, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (all) => all.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { db: db as unknown as SupabaseClient, cookies: [...jar].map(([name, value]) => ({ name, value, url: "http://localhost:3000" })) };
}

/** An account with a confirmed email that hasn't chosen a pen name yet. */
export async function newAccount(name = "poet"): Promise<{ id: string; email: string; password: string; pen: string }> {
  const pen = `${name}_${newId()}`;
  const email = `${pen}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error) throw new Error(`Couldn't make a test account. Is local Supabase running (npx supabase start)? ${error.message}`);
  return { id: data.user.id, email, password: PASSWORD, pen };
}

type NewPoet = {
  /** Profile fields, set as the poet. */
  profile?: Record<string, unknown>;
  /** Fields only the server may set, such as is_admin. */
  server?: Record<string, unknown>;
  context?: BrowserContextOptions;
};

/**
 * `poet("asha")` gives a signed-in poet with their own phone. Accounts are made straight in
 * the database, so a test spends its time on the screens it is about. Signing up through the
 * app itself is covered in jam.spec.ts and accounts.spec.ts.
 */
export const test = base.extend<{ poet: (name?: string, options?: NewPoet) => Promise<Poet> }>({
  poet: async ({ browser }, provide) => {
    const open: { close: () => Promise<void> }[] = [];
    await provide(async (name, { profile, server, context: options } = {}) => {
      const account = await newAccount(name);
      const now = new Date().toISOString();
      const { db } = await signIn(account.email, account.password);
      await must(db.from("profiles").update({ pen_name: account.pen, onboarded_at: now, pledged_at: now, languages: ["en"], ...profile }).eq("id", account.id).select("id").single());
      if (server) await must(admin.from("profiles").update(server).eq("id", account.id).select("id").single());
      // The browser gets a sign-in of its own, so signing out there doesn't end this one.
      const { cookies } = await signIn(account.email, account.password);
      const context = await browser.newContext(options);
      open.push(context);
      await context.addCookies(cookies);
      return { ...account, db, page: await context.newPage() };
    });
    await Promise.all(open.map((c) => c.close()));
  },
});

type NewJam = { title: string; line?: string; form?: string; lines?: number; language?: string; prompt?: string; circle?: string };

/** Starts a jam (free verse of 4 lines unless told otherwise) and returns its id. */
export async function startJam(by: Person, { title, line = "the kettle starts to sing", form = "free", lines = 4, language = "en", prompt = "", circle }: NewJam): Promise<string> {
  return (await must(
    by.db.rpc(circle ? "create_circle_jam" : "create_jam", {
      ...(circle ? { p_circle: circle } : {}),
      p_form: form,
      p_language: language,
      p_title: title,
      p_prompt: prompt,
      p_line_count: lines,
      p_first_line: line,
    }),
  )) as string;
}

export async function joinJam(who: Person, jam: string) {
  const { error } = await who.db.rpc("join_jam", { p_jam: jam });
  if (error) throw new Error(error.message);
}

export async function addLine(who: Person, jam: string, body: string) {
  const { error } = await who.db.rpc("add_line", { p_jam: jam, p_body: body });
  if (error) throw new Error(error.message);
}

/** A finished two-line poem by two poets. Returns its id. */
export async function finishPoem([first, second]: [Person, Person], jam: Omit<NewJam, "form" | "lines"> & { ending?: string }): Promise<string> {
  const id = await startJam(first, { ...jam, lines: 2 });
  await joinJam(second, id);
  await addLine(second, id, jam.ending ?? "and the whole house listens");
  return id;
}

export async function startCircle(owner: Person, name: string): Promise<{ id: string; code: string }> {
  const id = (await must(owner.db.rpc("create_circle", { p_name: name, p_about: "" }))) as string;
  const { invite_code } = await must(owner.db.from("circles").select("invite_code").eq("id", id).single());
  return { id, code: invite_code as string };
}

export async function joinCircle(who: Person, code: string) {
  await must(who.db.rpc("join_circle", { p_code: code }));
}

export async function follow(who: Person, whom: Person) {
  await must(who.db.rpc("follow_user", { p_target: whom.id }));
}

export const poemCard = (page: Page, title: string) => page.getByTestId("poem-card").filter({ hasText: title });

export const missingPage = (page: Page) => page.getByText("This page drifted away, like a line nobody finished.");

/** The short note that slides in at the top after something was done or refused. */
export const note = (page: Page, text: string | RegExp) => page.locator("[role=alert], [role=status]").getByText(text);
