import { beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { admin, ANON, isUp, poet, URL, type Poet } from "./helpers";

const up = await isUp();
const d = up ? describe : describe.skip;

d("profiles", () => {
  it("creates a profile on sign-up and protects admin columns", async () => {
    const g = await poet();
    const { data } = await g.db.from("profiles").select("is_admin, suspended_at").eq("id", g.id).single();
    expect(data).toEqual({ is_admin: false, suspended_at: null });
    await g.db.from("profiles").update({ is_admin: true }).eq("id", g.id);
    const { data: after } = await g.db.from("profiles").select("is_admin").eq("id", g.id).single();
    expect(after).toEqual({ is_admin: false });
  });

  it("only the bot script can mark bots, and bots can't be messaged", async () => {
    const [a, bot] = await Promise.all([poet(), poet()]);
    await a.db.from("profiles").update({ is_bot: true }).eq("id", a.id);
    expect((await admin.from("profiles").select("is_bot").eq("id", a.id).single()).data!.is_bot).toBe(false);
    await admin.from("profiles").update({ is_bot: true }).eq("id", bot.id);
    expect((await a.db.rpc("start_conversation", { p_target: bot.id })).error?.message).toMatch(/bots/);
  });

  it("has no guest accounts and needs a confirmed email to sign in", async () => {
    const db = createClient(URL, ANON, { auth: { persistSession: false } });
    expect((await db.auth.signInAnonymously()).error).toBeTruthy();
    const email = `unconfirmed_${Date.now()}@example.test`;
    const { data, error } = await db.auth.signUp({ email, password: "password123" });
    expect(error).toBeNull();
    expect(data.session).toBeNull();
    const signIn = await db.auth.signInWithPassword({ email, password: "password123" });
    expect(signIn.error?.message).toMatch(/not confirmed/i);
  });

  it("rejects bad pen names and duplicate pen names", async () => {
    const a = await poet();
    const b = await poet();
    const bad = await a.db.from("profiles").update({ pen_name: "Bad Name!" }).eq("id", a.id);
    expect(bad.error).toBeTruthy();
    const dup = await b.db.from("profiles").update({ pen_name: a.pen }).eq("id", b.id);
    expect(dup.error?.message).toMatch(/duplicate/);
  });

  it("cannot edit someone else's profile", async () => {
    const a = await poet();
    const b = await poet();
    await b.db.from("profiles").update({ bio: "hacked" }).eq("id", a.id);
    const { data } = await admin.from("profiles").select("bio").eq("id", a.id).single();
    expect(data!.bio).toBeNull();
  });
});

d("jams", () => {
  let a: Poet, b: Poet, c: Poet;
  beforeAll(async () => {
    [a, b, c] = await Promise.all([poet(), poet(), poet()]);
  });

  it("runs a haiku from start to finish with turn rules", async () => {
    const { data: jamId, error } = await a.db.rpc("create_jam", {
      p_form: "haiku", p_language: "en", p_title: "Rain", p_prompt: "", p_line_count: 9, p_first_line: "monsoon on the roof",
    });
    expect(error).toBeNull();

    const { data: jam } = await a.db.from("jams").select("line_count, status, invite_code").eq("id", jamId).single();
    expect(jam!.line_count).toBe(3);

    // Same poet can't write twice in a row
    const twice = await a.db.rpc("add_line", { p_jam: jamId, p_body: "again" });
    expect(twice.error?.message).toMatch(/someone else/);

    // Non-members can't write
    const outsider = await b.db.rpc("add_line", { p_jam: jamId, p_body: "sneaky" });
    expect(outsider.error?.message).toMatch(/join/);

    // Join by invite code
    const joined = await b.db.rpc("join_jam_by_code", { p_code: jam!.invite_code.toLowerCase() });
    expect(joined.data).toBe(jamId);
    expect((await b.db.rpc("add_line", { p_jam: jamId, p_body: "my grandmother hums" })).error).toBeNull();

    // A gets notified of B's line
    const { data: notes } = await a.db.from("notifications").select("type").eq("jam_id", jamId);
    expect(notes!.map((n) => n.type)).toContain("jam_line");

    expect((await a.db.rpc("add_line", { p_jam: jamId, p_body: "the old songs return" })).error).toBeNull();
    const { data: done } = await a.db.from("jams").select("status, finished_at").eq("id", jamId).single();
    expect(done!.status).toBe("finished");
    expect(done!.finished_at).toBeTruthy();

    // Everyone is told it's finished; nobody can add more or join
    const { data: fin } = await b.db.from("notifications").select("type").eq("jam_id", jamId).eq("type", "jam_finished");
    expect(fin).toHaveLength(1);
    expect((await b.db.rpc("add_line", { p_jam: jamId, p_body: "extra" })).error?.message).toMatch(/finished/);
    expect((await c.db.rpc("join_jam", { p_jam: jamId })).error?.message).toMatch(/finished/);
  });

  it("adds a line written offline only at its own place, and only once", async () => {
    const [x, y, z, outsider] = await Promise.all([poet(), poet(), poet(), poet()]);
    const { data: jam } = await x.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 4, p_first_line: "one" });
    await Promise.all([y, z].map((p) => p.db.rpc("join_jam", { p_jam: jam })));
    const at = async (p: Poet, body: string, position: number | null) => (await p.db.rpc("add_line_at", { p_jam: jam, p_body: body, p_position: position })).error?.message;
    const poem = async () => (await admin.from("lines").select("body").eq("jam_id", jam).order("position")).data!.map((l) => l.body);

    // Every rule of add_line still applies.
    expect(await at(x, "me again", 2)).toMatch(/wait for someone else/);
    expect(await at(outsider, "sneaky", 2)).toMatch(/join the jam/);
    await admin.from("profiles").update({ suspended_at: new Date().toISOString() }).eq("id", y.id);
    expect(await at(y, "two", 2)).toMatch(/not allowed/);
    await admin.from("profiles").update({ suspended_at: null }).eq("id", y.id);
    const visitor = createClient(URL, ANON, { auth: { persistSession: false } });
    expect((await visitor.rpc("add_line_at", { p_jam: jam, p_body: "hi", p_position: 2 })).error?.code).toBe("42501");
    expect(await poem()).toEqual(["one"]);

    // Two poets at once: one gets the place, the other hears why not.
    const both = await Promise.all([at(y, " two ", 2), at(z, "also two", 2)]);
    expect(both.filter((e) => e === undefined)).toHaveLength(1);
    expect(both.filter(Boolean)).toEqual(["someone else wrote this line first"]);
    const [winner, loser] = both[0] === undefined ? [y, z] : [z, y];
    const words = winner === y ? " two " : "also two";

    // The answer got lost and it's sent again: fine, but added once. Even after the next line.
    expect(await at(winner, words, 2)).toBeUndefined();
    expect(await at(loser, "three", 3)).toBeUndefined();
    expect(await at(winner, words, 2)).toBeUndefined();
    expect(await at(winner, "other words", 2)).toMatch(/already wrote/);
    for (const place of [0, 9, null]) expect(await at(winner, "lost", place)).toMatch(/has changed/);
    expect(await poem()).toEqual(["one", words.trim(), "three"]);

    // A retry of the line that finished the poem is fine too.
    expect(await at(winner, "four", 4)).toBeUndefined();
    expect(await at(winner, "four", 4)).toBeUndefined();
    expect(await at(loser, "five", 5)).toMatch(/finished/);
    expect(await poem()).toHaveLength(4);
  });

  it("caps members at the line count and blocks direct inserts", async () => {
    const { data: jamId } = await a.db.rpc("create_jam", { p_form: "kural", p_language: "ta", p_title: "", p_prompt: "", p_line_count: 0, p_first_line: "" });
    expect((await b.db.rpc("join_jam", { p_jam: jamId })).error).toBeNull();
    expect((await c.db.rpc("join_jam", { p_jam: jamId })).error?.message).toMatch(/full/);
    const direct = await c.db.from("lines").insert({ jam_id: jamId, author_id: c.id, position: 1, body: "x" });
    expect(direct.error).toBeTruthy();
  });

  it("accepts launch languages and older ones, and rejects unknown ones", async () => {
    for (const lang of ["es", "ja", "zh", "id", "ta"]) {
      const res = await a.db.rpc("create_jam", { p_form: "free", p_language: lang, p_title: "", p_prompt: "", p_line_count: 2, p_first_line: "" });
      expect(res.error).toBeNull();
    }
    const bad = await a.db.rpc("create_jam", { p_form: "free", p_language: "xx", p_title: "", p_prompt: "", p_line_count: 2, p_first_line: "" });
    expect(bad.error).toBeTruthy();
    expect((await a.db.from("profiles").update({ languages: ["en", "es", "bn"] }).eq("id", a.id)).error).toBeNull();
    expect((await a.db.from("profiles").update({ languages: ["en", "klingon"] }).eq("id", a.id)).error).toBeTruthy();
  });

  it("lets un-onboarded or suspended poets do nothing", async () => {
    await admin.from("profiles").update({ suspended_at: new Date().toISOString() }).eq("id", c.id);
    const res = await c.db.rpc("create_jam", { p_form: "haiku", p_language: "en", p_title: "", p_prompt: "", p_line_count: 3, p_first_line: "" });
    expect(res.error).toBeTruthy();
    await admin.from("profiles").update({ suspended_at: null }).eq("id", c.id);
  });
});

d("follows", () => {
  it("follows public accounts instantly and private ones by request", async () => {
    const [a, pub, priv] = await Promise.all([poet(), poet(), poet({ private: true })]);

    expect((await a.db.rpc("follow_user", { p_target: pub.id })).data).toBe("accepted");
    expect((await a.db.rpc("follow_user", { p_target: priv.id })).data).toBe("pending");

    // Private profile is hidden until accepted
    expect((await a.db.rpc("can_view_profile", { target: priv.id })).data).toBe(false);
    const { data: req } = await priv.db.from("notifications").select("type, actor_id").eq("user_id", priv.id);
    expect(req).toEqual([{ type: "follow_request", actor_id: a.id }]);

    // Only the followee can accept
    await a.db.from("follows").update({ status: "accepted" }).eq("follower_id", a.id).eq("followee_id", priv.id);
    expect((await a.db.rpc("can_view_profile", { target: priv.id })).data).toBe(false);
    await priv.db.from("follows").update({ status: "accepted" }).eq("follower_id", a.id).eq("followee_id", priv.id);
    expect((await a.db.rpc("can_view_profile", { target: priv.id })).data).toBe(true);
    const { data: acc } = await a.db.from("notifications").select("type").eq("actor_id", priv.id);
    expect(acc!.map((x) => x.type)).toContain("follow_accepted");

    const { data: stats } = await a.db.rpc("profile_stats", { p_user: a.id });
    expect(stats.following).toBe(2);
  });

  it("making an account public accepts pending requests", async () => {
    const [a, priv] = await Promise.all([poet(), poet({ private: true })]);
    await a.db.rpc("follow_user", { p_target: priv.id });
    await priv.db.from("profiles").update({ is_private: false }).eq("id", priv.id);
    const { data } = await a.db.from("follows").select("status").eq("follower_id", a.id).eq("followee_id", priv.id).single();
    expect(data!.status).toBe("accepted");
  });

  it("blocking removes follows both ways and prevents new ones", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    await a.db.rpc("follow_user", { p_target: b.id });
    await b.db.rpc("follow_user", { p_target: a.id });
    await a.db.from("blocks").insert({ blocker_id: a.id, blocked_id: b.id });
    const { data } = await admin.from("follows").select("*").or(`follower_id.eq.${a.id},follower_id.eq.${b.id}`);
    expect(data).toHaveLength(0);
    expect((await b.db.rpc("follow_user", { p_target: a.id })).error?.message).toMatch(/cannot/);
    // B can't see A's block list
    const { data: seen } = await b.db.from("blocks").select("*");
    expect(seen).toHaveLength(0);
  });
});

d("direct messages", () => {
  it("puts strangers in requests, and lets friends chat directly", async () => {
    const [a, b, outsider] = await Promise.all([poet(), poet(), poet()]);

    const { data: conv, error } = await a.db.rpc("start_conversation", { p_target: b.id });
    expect(error).toBeNull();
    // Starting again reuses the chat
    expect((await a.db.rpc("start_conversation", { p_target: b.id })).data).toBe(conv);

    const { data: members } = await admin.from("conversation_members").select("user_id, status").eq("conversation_id", conv);
    expect(members!.find((m) => m.user_id === b.id)!.status).toBe("request");

    expect((await a.db.from("messages").insert({ conversation_id: conv, sender_id: a.id, body: "hello!" })).error).toBeNull();
    // B can read but not reply until accepted
    expect((await b.db.from("messages").select("body").eq("conversation_id", conv)).data).toEqual([{ body: "hello!" }]);
    expect((await b.db.from("messages").insert({ conversation_id: conv, sender_id: b.id, body: "hi" })).error).toBeTruthy();
    // B can't promote themselves to anything but accepted, and outsiders see nothing
    await b.db.from("conversation_members").update({ status: "accepted" }).eq("conversation_id", conv).eq("user_id", b.id);
    expect((await b.db.from("messages").insert({ conversation_id: conv, sender_id: b.id, body: "hi" })).error).toBeNull();
    expect((await outsider.db.from("messages").select("*").eq("conversation_id", conv)).data).toEqual([]);
    expect((await outsider.db.from("messages").insert({ conversation_id: conv, sender_id: outsider.id, body: "x" })).error).toBeTruthy();

    // One unread message notification per chat
    await a.db.from("messages").insert({ conversation_id: conv, sender_id: a.id, body: "second" });
    const { data: notes } = await b.db.from("notifications").select("type").eq("conversation_id", conv).is("read_at", null);
    expect(notes).toHaveLength(1);

    // Blocking stops messages
    await b.db.from("blocks").insert({ blocker_id: b.id, blocked_id: a.id });
    expect((await a.db.from("messages").insert({ conversation_id: conv, sender_id: a.id, body: "still there?" })).error).toBeTruthy();
  });

  it("respects each person's DM setting", async () => {
    const [a, closed, picky] = await Promise.all([poet(), poet({ dm: "nobody" }), poet({ dm: "following" })]);
    expect((await a.db.rpc("start_conversation", { p_target: closed.id })).error?.message).toMatch(/does not accept/);
    expect((await a.db.rpc("start_conversation", { p_target: picky.id })).error?.message).toMatch(/only accepts/);
    await picky.db.rpc("follow_user", { p_target: a.id });
    const { data: conv } = await a.db.rpc("start_conversation", { p_target: picky.id });
    const { data: m } = await admin.from("conversation_members").select("status").eq("conversation_id", conv).eq("user_id", picky.id).single();
    expect(m!.status).toBe("accepted");
  });

  it("lets a recipient decline a request", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const { data: conv } = await a.db.rpc("start_conversation", { p_target: b.id });
    expect((await b.db.rpc("decline_conversation", { p_conversation: conv })).error).toBeNull();
    const { data } = await admin.from("conversations").select("id").eq("id", conv);
    expect(data).toHaveLength(0);
  });
});

d("reports, admin and account deletion", () => {
  it("only admins see others' reports and can remove lines", async () => {
    const [a, b, mod] = await Promise.all([poet(), poet(), poet()]);
    await admin.from("profiles").update({ is_admin: true }).eq("id", mod.id);
    const { data: jamId } = await a.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 4, p_first_line: "a rude line" });
    const { data: line } = await a.db.from("lines").select("id").eq("jam_id", jamId).single();

    expect((await b.db.from("reports").insert({ reporter_id: b.id, target_type: "line", target_id: line!.id, reason: "rude" })).error).toBeNull();
    expect((await a.db.from("reports").select("*")).data).toEqual([]);
    expect((await mod.db.from("reports").select("id").eq("target_id", line!.id)).data).toHaveLength(1);

    expect((await b.db.rpc("admin_remove_line", { p_line: line!.id })).error).toBeTruthy();
    expect((await mod.db.rpc("admin_remove_line", { p_line: line!.id })).error).toBeNull();
    const { data: after } = await a.db.from("lines").select("body").eq("id", line!.id).single();
    expect(after!.body).toBe("[removed by moderator]");

    // Admin can suspend
    expect((await mod.db.from("profiles").update({ suspended_at: new Date().toISOString() }).eq("id", a.id)).error).toBeNull();
    const { data: susp } = await admin.from("profiles").select("suspended_at").eq("id", a.id).single();
    expect(susp!.suspended_at).toBeTruthy();
  });

  it("deletes an account but keeps shared poems", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const { data: jamId } = await a.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 2, p_first_line: "first" });
    await b.db.rpc("join_jam", { p_jam: jamId });
    await b.db.rpc("add_line", { p_jam: jamId, p_body: "second" });
    expect((await a.db.rpc("delete_my_account")).error).toBeNull();
    expect((await admin.from("profiles").select("id").eq("id", a.id)).data).toHaveLength(0);
    const { data: lines } = await b.db.from("lines").select("author_id, body").eq("jam_id", jamId).order("position");
    expect(lines).toEqual([
      { author_id: null, body: "first" },
      { author_id: b.id, body: "second" },
    ]);
  });
});

async function finishedJam(a: Poet, b: Poet, lines: [string, string], language = "en", title = "") {
  const { data: jamId } = await a.db.rpc("create_jam", { p_form: "free", p_language: language, p_title: title, p_prompt: "", p_line_count: 2, p_first_line: lines[0] });
  await b.db.rpc("join_jam", { p_jam: jamId });
  await b.db.rpc("add_line", { p_jam: jamId, p_body: lines[1] });
  return jamId as string;
}

d("comments", () => {
  it("allows comments only on finished poems, notifies the poets, and lets poets remove them", async () => {
    const [a, b, reader, stranger] = await Promise.all([poet(), poet(), poet(), poet()]);
    const { data: openJam } = await a.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 3, p_first_line: "one" });
    expect((await reader.db.from("comments").insert({ jam_id: openJam, author_id: reader.id, body: "too soon" })).error).toBeTruthy();

    const jamId = await finishedJam(a, b, ["salt on the wind", "the boats come home"]);
    const { data: c1, error } = await reader.db.from("comments").insert({ jam_id: jamId, author_id: reader.id, body: "lovely ending" }).select("id").single();
    expect(error).toBeNull();
    // Can't comment as someone else
    expect((await reader.db.from("comments").insert({ jam_id: jamId, author_id: a.id, body: "fake" })).error).toBeTruthy();

    // Both poets are notified, the commenter isn't
    const { data: notes } = await admin.from("notifications").select("user_id").eq("jam_id", jamId).eq("type", "comment");
    expect(notes!.map((n) => n.user_id).sort()).toEqual([a.id, b.id].sort());

    // A stranger can't delete it; a poet of the poem can
    await stranger.db.from("comments").delete().eq("id", c1!.id);
    expect((await admin.from("comments").select("id").eq("id", c1!.id)).data).toHaveLength(1);
    await b.db.from("comments").delete().eq("id", c1!.id);
    expect((await admin.from("comments").select("id").eq("id", c1!.id)).data).toHaveLength(0);

    // Blocked by the poem's starter: can't comment, and comments are hidden both ways
    const { data: c2 } = await stranger.db.from("comments").insert({ jam_id: jamId, author_id: stranger.id, body: "nice" }).select("id").single();
    await a.db.from("blocks").insert({ blocker_id: a.id, blocked_id: stranger.id });
    expect((await stranger.db.from("comments").insert({ jam_id: jamId, author_id: stranger.id, body: "again" })).error).toBeTruthy();
    expect((await a.db.from("comments").select("id").eq("id", c2!.id)).data).toEqual([]);
  });
});

d("search", () => {
  it("finds poets by name and poems by any word, in any script, treating % literally", async () => {
    const [a, b, viewer] = await Promise.all([poet(), poet(), poet()]);
    await a.db.from("profiles").update({ display_name: "Kayal Vizhi" }).eq("id", a.id);
    const people = (await viewer.db.rpc("search_people", { p_q: "kayal viz" })).data as { id: string }[];
    expect(people.map((p) => p.id)).toContain(a.id);
    expect(((await viewer.db.rpc("search_people", { p_q: a.pen })).data as { id: string }[])[0].id).toBe(a.id);

    const tag = a.pen.slice(-6);
    const hindi = await finishedJam(a, b, [`बारिश ${tag}`, "मिट्टी ने याद किया"], "hi");
    const english = await finishedJam(a, b, [`kettle ${tag}`, "100% of the steam"], "en", `Morning ${tag}`);
    const find = async (q: string, lang: string | null = null) =>
      ((await viewer.db.rpc("search_poems", { p_q: q, p_language: lang })).data as { id: string }[]).map((j) => j.id);
    expect(await find(`बारिश ${tag}`)).toEqual([hindi]);
    expect(await find(`Morning ${tag}`)).toEqual([english]);
    expect(await find(tag, "hi")).toEqual([hindi]);
    expect(await find("100%")).toContain(english);
    expect(await find(`k_ttle ${tag}`)).toEqual([]); // _ isn't a wildcard
    expect(await find("x")).toEqual([]); // too short

    // Blocked people don't show up
    await a.db.from("blocks").insert({ blocker_id: a.id, blocked_id: viewer.id });
    expect(((await viewer.db.rpc("search_people", { p_q: a.pen })).data as unknown[]).length).toBe(0);
  });
});

d("rate limits", () => {
  it("stops message floods", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    await b.db.rpc("follow_user", { p_target: a.id });
    const { data: conv } = await a.db.rpc("start_conversation", { p_target: b.id });
    for (let i = 0; i < 20; i++) {
      expect((await a.db.from("messages").insert({ conversation_id: conv, sender_id: a.id, body: `m${i}` })).error).toBeNull();
    }
    const blocked = await a.db.from("messages").insert({ conversation_id: conv, sender_id: a.id, body: "one too many" });
    expect(blocked.error?.message).toMatch(/very fast/);
  });

  it("stops comment floods", async () => {
    const [a, b, c] = await Promise.all([poet(), poet(), poet()]);
    const jamId = await finishedJam(a, b, ["first", "second"]);
    for (let i = 0; i < 8; i++) expect((await c.db.from("comments").insert({ jam_id: jamId, author_id: c.id, body: `c${i}` })).error).toBeNull();
    expect((await c.db.from("comments").insert({ jam_id: jamId, author_id: c.id, body: "more" })).error?.message).toMatch(/commenting very fast/);
  });
});

d("more forms", () => {
  it("fixes line counts for doha, sher and shloka, and keeps ghazals to whole couplets", async () => {
    const a = await poet();
    const count = async (form: string, n: number) => {
      const { data: id, error } = await a.db.rpc("create_jam", { p_form: form, p_language: "hi", p_title: "", p_prompt: "", p_line_count: n, p_first_line: "" });
      expect(error).toBeNull();
      return (await admin.from("jams").select("line_count").eq("id", id).single()).data!.line_count;
    };
    expect(await count("doha", 9)).toBe(2);
    expect(await count("sher", 9)).toBe(2);
    expect(await count("shloka", 9)).toBe(4);
    expect(await count("ghazal", 7)).toBe(6);
    expect(await count("ghazal", 20)).toBe(12);
    expect(await count("ghazal", 2)).toBe(6);
  });
});

d("quick jam", () => {
  it("has three lines and refuses a line over 17 words", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const long = Array.from({ length: 18 }, (_, i) => `w${i}`).join(" ");
    const tooLong = await a.db.rpc("create_jam", { p_form: "quick", p_language: "en", p_title: "", p_prompt: "", p_line_count: 9, p_first_line: long });
    expect(tooLong.error?.message).toMatch(/17 words/);
    const { data: id, error } = await a.db.rpc("create_jam", { p_form: "quick", p_language: "en", p_title: "", p_prompt: "", p_line_count: 9, p_first_line: "a train leaves at dawn" });
    expect(error).toBeNull();
    expect((await admin.from("jams").select("line_count").eq("id", id).single()).data!.line_count).toBe(3);
    expect((await b.db.rpc("join_jam", { p_jam: id })).error).toBeNull();
    expect((await b.db.rpc("add_line", { p_jam: id, p_body: long })).error?.message).toMatch(/17 words/);
    const seventeen = long.split(" ").slice(0, 17).join(" ");
    expect((await b.db.rpc("add_line", { p_jam: id, p_body: seventeen })).error).toBeNull();
  });
});

d("push subscriptions", () => {
  it("keeps each device subscription private and the push settings locked", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const sub = { endpoint: `https://push.example/${a.id}`, p256dh: "key", auth: "secret" };
    expect((await a.db.from("push_subscriptions").insert({ user_id: a.id, ...sub })).error).toBeNull();
    expect((await b.db.from("push_subscriptions").insert({ user_id: a.id, ...sub, endpoint: sub.endpoint + "x" })).error).toBeTruthy();
    expect((await b.db.from("push_subscriptions").select("id").eq("user_id", a.id)).data).toEqual([]);
    expect((await a.db.rpc("set_push_config", { p_url: "https://evil.example", p_secret: "x" })).error).toBeTruthy();
  });
});

d("scale groundwork", () => {
  it("keeps like and comment counts on each poem", async () => {
    const [a, b, reader] = await Promise.all([poet(), poet(), poet()]);
    const jamId = await finishedJam(a, b, ["counted lines", "add up"]);
    const counts = async () => (await admin.from("jams").select("like_count, comment_count").eq("id", jamId).single()).data;
    await reader.db.from("likes").insert({ jam_id: jamId, user_id: reader.id });
    await a.db.from("likes").insert({ jam_id: jamId, user_id: a.id });
    const { data: c } = await reader.db.from("comments").insert({ jam_id: jamId, author_id: reader.id, body: "lovely" }).select("id").single();
    expect(await counts()).toEqual({ like_count: 2, comment_count: 1 });
    await a.db.from("likes").delete().eq("jam_id", jamId).eq("user_id", a.id);
    await reader.db.from("comments").delete().eq("id", c!.id);
    expect(await counts()).toEqual({ like_count: 1, comment_count: 0 });
  });

  it("keeps an unread counter that people can't change themselves", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const unread = async () => (await admin.from("profiles").select("unread_notifications").eq("id", b.id).single()).data!.unread_notifications;
    await admin.from("notifications").insert([
      { user_id: b.id, actor_id: a.id, type: "follow" },
      { user_id: b.id, actor_id: a.id, type: "follow" },
      { user_id: b.id, actor_id: a.id, type: "message" },
    ]);
    expect(await unread()).toBe(2);
    await b.db.from("profiles").update({ unread_notifications: 99 }).eq("id", b.id);
    expect(await unread()).toBe(2);
    await b.db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", b.id).is("read_at", null);
    expect(await unread()).toBe(0);
  });

  it("queues push notifications and hands each one out once", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    await b.db.from("push_subscriptions").insert({ user_id: b.id, endpoint: `https://push.example/q/${b.id}`, p256dh: "k", auth: "s" });
    const { data: n } = await admin.from("notifications").insert({ user_id: b.id, actor_id: a.id, type: "follow" }).select("id").single();
    expect((await b.db.rpc("claim_push_batch", { p_limit: 10 })).error).toBeTruthy();
    const claimed: string[] = [];
    for (let i = 0; i < 5 && !claimed.includes(n!.id); i++) claimed.push(...(((await admin.rpc("claim_push_batch", { p_limit: 1000 })).data ?? []) as string[]));
    expect(claimed.filter((id) => id === n!.id)).toHaveLength(1);
    const again = ((await admin.rpc("claim_push_batch", { p_limit: 1000 })).data ?? []) as string[];
    expect(again).not.toContain(n!.id);
  });

  it("answers when the newest poem finished", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const jamId = await finishedJam(a, b, ["the newest", "one yet"]);
    const { data: jam } = await admin.from("jams").select("finished_at").eq("id", jamId).single();
    const { data: latest } = await a.db.rpc("latest_finished_at");
    expect(Date.parse(latest as string)).toBeGreaterThanOrEqual(Date.parse(jam!.finished_at));
  });
});

d("jamming", () => {
  it("quick match seats each poet in an open jam and never overfills one", async () => {
    const starter = await poet();
    // A few jams with free seats, so there is always somewhere to go.
    for (let i = 0; i < 8; i++) {
      await starter.db.rpc("create_jam", { p_form: "quick", p_language: "en", p_title: "", p_prompt: "", p_line_count: 2, p_first_line: `seat ${i}` });
    }
    const poets = await Promise.all(Array.from({ length: 12 }, () => poet()));
    const results = await Promise.all(poets.map((p) => p.db.rpc("quick_match", {})));
    for (const [i, r] of results.entries()) {
      expect(r.error).toBeNull();
      expect(r.data).toBeTruthy();
      const { data: member } = await admin.from("jam_members").select("user_id").eq("jam_id", r.data).eq("user_id", poets[i].id);
      expect(member).toHaveLength(1);
    }
    for (const id of new Set(results.map((r) => r.data as string))) {
      const { count } = await admin.from("jam_members").select("user_id", { count: "exact", head: true }).eq("jam_id", id);
      const { data: jam } = await admin.from("jams").select("line_count, status").eq("id", id).single();
      expect(jam!.status).toBe("open");
      expect(count!).toBeLessThanOrEqual(jam!.line_count);
    }
    // A second tap never puts you in a jam you are already in.
    const again = await poets[0].db.rpc("quick_match", {});
    if (again.data) expect(again.data).not.toBe(results[0].data);
  });

  it("lets only the starter set a photo of their own, and only while the jam is open", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const { data: jamId } = await a.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 2, p_first_line: "under the bridge" });
    const mine = `${a.id}/sunset.webp`;
    expect((await b.db.rpc("set_jam_photo", { p_jam: jamId, p_path: `${b.id}/x.webp` })).error).toBeTruthy();
    expect((await a.db.rpc("set_jam_photo", { p_jam: jamId, p_path: `${b.id}/x.webp` })).error).toBeTruthy();
    expect((await a.db.rpc("set_jam_photo", { p_jam: jamId, p_path: "../../etc.webp" })).error).toBeTruthy();
    expect((await a.db.rpc("set_jam_photo", { p_jam: jamId, p_path: mine })).error).toBeNull();
    expect((await admin.from("jams").select("photo_path").eq("id", jamId).single()).data!.photo_path).toBe(mine);
    await b.db.rpc("join_jam", { p_jam: jamId });
    await b.db.rpc("add_line", { p_jam: jamId, p_body: "the river keeps time" });
    expect((await a.db.rpc("set_jam_photo", { p_jam: jamId, p_path: null })).error).toBeTruthy();
  });

  it("keeps the pledge once taken", async () => {
    const g = await poet();
    const when = new Date().toISOString();
    await g.db.from("profiles").update({ pledged_at: when }).eq("id", g.id);
    await g.db.from("profiles").update({ pledged_at: null }).eq("id", g.id);
    const { data } = await admin.from("profiles").select("pledged_at").eq("id", g.id).single();
    expect(Date.parse(data!.pledged_at)).toBe(Date.parse(when));
  });

  it("lets only admins pick finished poems, and tells the poets", async () => {
    const [a, b, editor] = await Promise.all([poet(), poet(), poet()]);
    await admin.from("profiles").update({ is_admin: true }).eq("id", editor.id);
    const jamId = await finishedJam(a, b, ["a lantern left on", "for whoever comes late"]);
    const { data: openJam } = await a.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 3, p_first_line: "not yet" });
    expect((await a.db.from("picks").insert({ jam_id: jamId, picked_by: a.id })).error).toBeTruthy();
    expect((await editor.db.from("picks").insert({ jam_id: openJam, picked_by: editor.id })).error).toBeTruthy();
    expect((await editor.db.from("picks").insert({ jam_id: jamId, picked_by: editor.id })).error).toBeNull();
    const { data: notes } = await admin.from("notifications").select("user_id").eq("jam_id", jamId).eq("type", "pick");
    expect(notes!.map((n) => n.user_id).sort()).toEqual([a.id, b.id].sort());
    expect((await a.db.from("picks").select("jam_id").eq("jam_id", jamId)).data).toHaveLength(1);
    await a.db.from("picks").delete().eq("jam_id", jamId);
    expect((await admin.from("picks").select("jam_id").eq("jam_id", jamId)).data).toHaveLength(1);
  });

  it("tells people when they are @mentioned, unless they blocked the writer", async () => {
    const [a, b, friend, blocker] = await Promise.all([poet(), poet(), poet(), poet()]);
    await blocker.db.from("blocks").insert({ blocker_id: blocker.id, blocked_id: a.id });
    const jamId = await finishedJam(a, b, [`for @${friend.pen} and @${blocker.pen}`, "who taught me rain"]);
    await a.db.from("comments").insert({ jam_id: jamId, author_id: a.id, body: `@${friend.pen.toUpperCase()} this one is yours, @nobody_here_x, email me@${b.pen}.com` });
    const mentions = async (id: string) =>
      (await admin.from("notifications").select("actor_id").eq("user_id", id).eq("type", "mention").eq("jam_id", jamId)).data!;
    expect(await mentions(friend.id)).toHaveLength(2);
    expect((await mentions(friend.id))[0].actor_id).toBe(a.id);
    expect(await mentions(blocker.id)).toHaveLength(0);
    expect(await mentions(b.id)).toHaveLength(0);
  });
});

d("rewards", () => {
  const profileOf = async (id: string) =>
    (await admin.from("profiles").select("karma, streak_days, best_streak").eq("id", id).single()).data!;

  it("adds karma for kind acts once each, in the background, and people can't change it", async () => {
    const [a, b, reader] = await Promise.all([poet(), poet(), poet()]);
    const jamId = await finishedJam(a, b, ["salt and lamplight", "the harbour keeps its word"]);
    await reader.db.from("likes").insert({ jam_id: jamId, user_id: reader.id });
    await reader.db.from("likes").delete().eq("jam_id", jamId).eq("user_id", reader.id);
    await reader.db.from("likes").insert({ jam_id: jamId, user_id: reader.id });
    await reader.db.from("comments").insert({ jam_id: jamId, author_id: reader.id, body: "the harbour line!" });
    await reader.db.from("comments").insert({ jam_id: jamId, author_id: reader.id, body: "again" });
    expect((await b.db.rpc("run_rewards_now")).error).toBeTruthy();
    await admin.rpc("run_rewards_now");
    // a: 1 line + 5 poem + 1 love received. reader: 1 love given + 2 comment.
    expect((await profileOf(a.id)).karma).toBe(7);
    expect((await profileOf(reader.id)).karma).toBe(3);
    await a.db.from("profiles").update({ karma: 9999, streak_days: 99 }).eq("id", a.id);
    expect((await profileOf(a.id)).karma).toBe(7);
  });

  it("counts a writing streak once a day and gives badges with a notification", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    await finishedJam(a, b, ["one", "two"]);
    await finishedJam(a, b, ["three", "four"]);
    expect(await profileOf(a.id)).toMatchObject({ streak_days: 1, best_streak: 1 });
    // Pretend a wrote yesterday too.
    await admin.from("profiles").update({ last_write_day: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10), streak_days: 6, best_streak: 6 }).eq("id", a.id);
    await finishedJam(a, b, ["five", "six"]);
    expect(await profileOf(a.id)).toMatchObject({ streak_days: 7, best_streak: 7 });
    await admin.rpc("run_rewards_now");
    const { data: badges } = await admin.from("badges").select("badge").eq("user_id", a.id);
    expect(badges!.map((x) => x.badge).sort()).toEqual(["first_line", "first_poem", "streak_7"]);
    const { data: notes } = await admin.from("notifications").select("detail").eq("user_id", a.id).eq("type", "badge");
    expect(notes).toHaveLength(3);
    expect((await b.db.from("badges").insert({ user_id: b.id, badge: "karma_1000" })).error).toBeTruthy();
  });

  it("keeps one mood per reader and names the poem's leading mood", async () => {
    const [a, b, r1, r2, r3] = await Promise.all([poet(), poet(), poet(), poet(), poet()]);
    const jamId = await finishedJam(a, b, ["the kettle sings", "nobody answers"]);
    await r1.db.from("mood_votes").insert({ jam_id: jamId, user_id: r1.id, mood: "sorrow" });
    await r2.db.from("mood_votes").insert({ jam_id: jamId, user_id: r2.id, mood: "calm" });
    await r3.db.from("mood_votes").insert({ jam_id: jamId, user_id: r3.id, mood: "calm" });
    expect((await r1.db.from("mood_votes").insert({ jam_id: jamId, user_id: r1.id, mood: "joy" })).error).toBeTruthy();
    expect((await r1.db.from("mood_votes").insert({ jam_id: jamId, user_id: r1.id, mood: "angry" })).error).toBeTruthy();
    const jam = async () => (await admin.from("jams").select("mood, mood_counts").eq("id", jamId).single()).data!;
    expect(await jam()).toEqual({ mood: "calm", mood_counts: { sorrow: 1, calm: 2 } });
    await r2.db.from("mood_votes").update({ mood: "sorrow" }).eq("jam_id", jamId).eq("user_id", r2.id);
    expect((await jam()).mood).toBe("sorrow");
    const { data: moods } = await r3.db.rpc("poet_moods", { p_user: a.id });
    expect(moods).toEqual({ sorrow: 1 });
  });

  it("enters a jam in this week's challenge", async () => {
    const [a, b] = await Promise.all([poet(), poet()]);
    const { data: jamId } = await a.db.rpc("create_jam", { p_form: "quick", p_language: "en", p_title: "", p_prompt: "", p_line_count: 3, p_first_line: "a kitchen at dawn" });
    expect((await b.db.rpc("enter_challenge", { p_jam: jamId })).error).toBeTruthy();
    expect((await a.db.rpc("enter_challenge", { p_jam: jamId })).error).toBeNull();
    const { data } = await admin.from("jams").select("prompt, challenge:challenges!jams_challenge_id_fkey(prompt, week_start)").eq("id", jamId).single();
    const ch = data!.challenge as unknown as { prompt: string; week_start: string };
    expect(data!.prompt).toBe(ch.prompt);
    expect(new Date(`${ch.week_start}T00:00:00Z`).getUTCDay()).toBe(1);
    expect((await a.db.from("challenges").insert({ week_start: "2027-01-04", title: "Nope", prompt: "Not an admin" })).error).toBeTruthy();
  });

  it("keeps circle jams out of the challenge", async () => {
    const a = await poet();
    const { data: circle } = await a.db.rpc("create_circle", { p_name: "Challengers", p_about: "" });
    const { data: jam } = await a.db.rpc("create_circle_jam", { p_circle: circle, p_form: "free", p_language: "en", p_title: "Ours", p_prompt: "", p_line_count: 2, p_first_line: "just us" });
    expect((await a.db.rpc("enter_challenge", { p_jam: jam })).error?.message).toMatch(/circle jams don't take part/);
    const { data } = await admin.from("jams").select("circle_id, challenge_id").eq("id", jam).single();
    expect(data).toEqual({ circle_id: circle, challenge_id: null });
  });

  it("keeps circle jams and chat to the circle's poets", async () => {
    const [owner, friend, outsider] = await Promise.all([poet(), poet(), poet()]);
    const { data: circleId } = await owner.db.rpc("create_circle", { p_name: "Sunday poets", p_about: "" });
    const { data: circle } = await owner.db.from("circles").select("invite_code, member_count").eq("id", circleId).single();
    expect((await outsider.db.from("circles").select("id").eq("id", circleId)).data).toEqual([]);
    expect((await friend.db.rpc("join_circle", { p_code: circle!.invite_code.toLowerCase() })).data).toBe(circleId);

    const { data: jamId, error } = await owner.db.rpc("create_circle_jam", { p_circle: circleId, p_form: "quick", p_language: "en", p_title: "Ours", p_prompt: "", p_line_count: 3, p_first_line: "only for us" });
    expect(error).toBeNull();
    expect((await outsider.db.from("jams").select("id").eq("id", jamId)).data).toEqual([]);
    expect((await outsider.db.from("lines").select("id").eq("jam_id", jamId)).data).toEqual([]);
    expect((await outsider.db.rpc("join_jam", { p_jam: jamId })).error).toBeTruthy();
    const matched = await outsider.db.rpc("quick_match", {});
    expect(matched.data).not.toBe(jamId);
    expect((await friend.db.rpc("join_jam", { p_jam: jamId })).error).toBeNull();
    const { data: invited } = await admin.from("notifications").select("type").eq("user_id", friend.id).eq("jam_id", jamId);
    expect(invited).toEqual([{ type: "circle_jam" }]);

    expect((await friend.db.from("circle_messages").insert({ circle_id: circleId, sender_id: friend.id, body: "hello circle" })).error).toBeNull();
    expect((await outsider.db.from("circle_messages").insert({ circle_id: circleId, sender_id: outsider.id, body: "let me in" })).error).toBeTruthy();
    expect((await outsider.db.from("circle_messages").select("id").eq("circle_id", circleId)).data).toEqual([]);
    expect((await owner.db.from("circle_messages").select("body").eq("circle_id", circleId)).data).toEqual([{ body: "hello circle" }]);
    expect((await admin.from("circles").select("member_count").eq("id", circleId).single()).data!.member_count).toBe(2);

    // The starter can't leave, but can remove a poet.
    expect((await owner.db.from("circle_members").delete({ count: "exact" }).eq("circle_id", circleId).eq("user_id", owner.id)).count).toBe(0);
    expect((await owner.db.from("circle_members").delete({ count: "exact" }).eq("circle_id", circleId).eq("user_id", friend.id)).count).toBe(1);
    expect((await friend.db.from("jams").select("id").eq("id", jamId)).data).toEqual([]);
  });

  it("stops a poet who left a circle from writing in or hearing about its jams", async () => {
    const [owner, friend, third] = await Promise.all([poet(), poet(), poet()]);
    const { data: circleId } = await owner.db.rpc("create_circle", { p_name: "Closed door", p_about: "" });
    const { data: circle } = await owner.db.from("circles").select("invite_code").eq("id", circleId).single();
    await friend.db.rpc("join_circle", { p_code: circle!.invite_code });
    await third.db.rpc("join_circle", { p_code: circle!.invite_code });
    const start = async (by: typeof owner, lines: number) =>
      (await by.db.rpc("create_circle_jam", { p_circle: circleId, p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: lines, p_first_line: "one" })).data as string;
    const done = await start(owner, 2);
    await friend.db.rpc("join_jam", { p_jam: done });
    expect((await friend.db.rpc("add_line", { p_jam: done, p_body: "two" })).error).toBeNull();
    const open = await start(owner, 2);
    await friend.db.rpc("join_jam", { p_jam: open });
    const theirs = await start(friend, 3);

    await owner.db.from("circle_members").delete().eq("circle_id", circleId).eq("user_id", friend.id);
    await admin.from("notifications").delete().eq("user_id", friend.id);

    await admin.from("follows").insert({ follower_id: friend.id, followee_id: third.id, status: "accepted" });
    for (const [rpc, args] of [
      ["add_line", { p_jam: open, p_body: "still here" }],
      ["invite_to_jam", { p_jam: open, p_target: third.id }],
      ["invite_to_jam", { p_jam: done, p_target: third.id }],
      ["set_jam_photo", { p_jam: theirs, p_path: null }],
      ["enter_challenge", { p_jam: theirs }],
    ] as const) expect((await friend.db.rpc(rpc, args)).error?.message, rpc).toBe("jam not found");
    expect((await third.db.rpc("join_jam", { p_jam: theirs })).error).toBeNull();
    expect((await third.db.rpc("invite_to_jam", { p_jam: theirs, p_target: friend.id })).error?.message).toBe("this person is not in the circle");

    // An @mention in a first line stays inside the circle too.
    const { data: names } = await admin.from("profiles").select("pen_name").eq("id", friend.id).single();
    await owner.db.rpc("create_circle_jam", { p_circle: circleId, p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 3, p_first_line: `miss you @${names!.pen_name}` });

    // The seat is free again, so the poem can still be finished.
    expect((await third.db.rpc("join_jam", { p_jam: open })).error).toBeNull();
    expect((await third.db.rpc("add_line", { p_jam: open, p_body: "the end" })).error).toBeNull();

    // Finished poems keep their poets, without telling the one who left about comments.
    expect((await owner.db.from("comments").insert({ jam_id: done, author_id: owner.id, body: "for us" })).error).toBeNull();
    expect((await admin.from("jam_members").select("user_id").eq("jam_id", done)).data).toHaveLength(2);
    expect((await admin.from("notifications").select("type").eq("user_id", friend.id)).data).toEqual([]);

    // Leaving by yourself works the same way.
    const last = await start(owner, 2);
    await third.db.rpc("join_jam", { p_jam: last });
    await third.db.from("circle_members").delete().eq("circle_id", circleId).eq("user_id", third.id);
    // A line that waited on their phone doesn't get in either, even if a seat were left behind.
    await admin.from("jam_members").insert({ jam_id: last, user_id: third.id });
    expect((await third.db.rpc("add_line_at", { p_jam: last, p_body: "late", p_position: 2 })).error?.message).toBe("jam not found");
    await admin.from("jam_members").delete().eq("jam_id", last).eq("user_id", third.id);
    expect((await admin.from("jam_members").select("user_id").eq("jam_id", last)).data).toEqual([{ user_id: owner.id }]);
  });
});
