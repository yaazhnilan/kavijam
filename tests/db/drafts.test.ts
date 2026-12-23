import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { admin, ANON, isUp, poet, URL, type Poet } from "./helpers";

const d = (await isUp()) ? describe : describe.skip;

const opened: [SupabaseClient, RealtimeChannel][] = [];

/** Joins a jam's drafts channel and collects what arrives. A refusal takes the server a few seconds, so ask in parallel. */
async function listen(db: SupabaseClient, jam: string, { isPrivate = true, topic = `typing:${jam}` } = {}) {
  await db.realtime.setAuth();
  const heard: string[] = [];
  const channel = db.channel(topic, { config: { private: isPrivate, presence: { key: "" } } });
  opened.push([db, channel]);
  channel.on("broadcast", { event: "draft" }, ({ payload }) => heard.push((payload as { text: string }).text));
  const here = () => Object.values(channel.presenceState<{ pen: string }>()).flat().map((p) => p.pen);
  channel.on("presence", { event: "sync" }, () => undefined);
  const joined = await new Promise<boolean>((done) => channel.subscribe((s) => (s === "SUBSCRIBED" ? done(true) : done(false))));
  if (!joined) channel.unsubscribe(); // it would keep asking
  const send = (text: string) => channel.send({ type: "broadcast", event: "draft", payload: { text } });
  return { joined, heard, here, send, channel, stop: () => db.removeChannel(channel) };
}

const start = async (by: Poet, circle: string | null) => {
  const jam = { p_form: "free", p_language: "en", p_title: "", p_prompt: "", p_line_count: 3, p_first_line: "one" };
  const { data, error } = circle ? await by.db.rpc("create_circle_jam", { ...jam, p_circle: circle }) : await by.db.rpc("create_jam", jam);
  if (error) throw error;
  return data as string;
};

d("live drafts", () => {
  let owner: Poet, friend: Poet, outsider: Poet;
  let circle: string, secret: string, open: string;
  const signedOut = createClient(URL, ANON, { auth: { persistSession: false } });

  beforeAll(async () => {
    [owner, friend, outsider] = await Promise.all([poet(), poet(), poet()]);
    circle = (await owner.db.rpc("create_circle", { p_name: "Quiet room", p_about: "" })).data as string;
    const { data } = await owner.db.from("circles").select("invite_code").eq("id", circle).single();
    await friend.db.rpc("join_circle", { p_code: data!.invite_code });
    [secret, open] = await Promise.all([start(owner, circle), start(owner, null)]);
  });
  afterEach(async () => {
    await Promise.all(opened.map(([db, ch]) => db.removeChannel(ch)));
  });
  afterAll(() => {
    for (const [db] of opened) db.realtime.disconnect();
  });

  it("reach a circle's poets, and nobody outside it", async () => {
    const [writer, reader, out, anon, openDoor] = await Promise.all([
      listen(owner.db, secret),
      listen(friend.db, secret),
      listen(outsider.db, secret),
      listen(signedOut, secret),
      listen(createClient(URL, ANON, { auth: { persistSession: false } }), secret, { isPrivate: false }),
    ]);
    expect([writer.joined, reader.joined, out.joined, anon.joined]).toEqual([true, true, false, false]);
    await writer.channel.track({ pen: owner.pen });
    await writer.send("a secret line");
    await expect.poll(() => reader.heard).toEqual(["a secret line"]);
    await expect.poll(() => reader.here()).toEqual([owner.pen]);
    // The old open channel can still be joined by anyone, but nothing private is said there.
    expect([out.heard, anon.heard, openDoor.heard, openDoor.here()]).toEqual([[], [], [], []]);
  });

  it("can be read by any signed-in visitor of an open jam, but sent only from a seat in it", async () => {
    const [reader, anon, first] = await Promise.all([listen(owner.db, open), listen(signedOut, open), listen(outsider.db, open)]);
    let visitor = first;
    expect([visitor.joined, anon.joined]).toEqual([true, false]);
    await visitor.channel.track({ pen: outsider.pen });
    await expect.poll(() => reader.here()).toEqual([outsider.pen]);
    await visitor.send("fake");

    await visitor.stop();
    expect((await outsider.db.rpc("join_jam", { p_jam: open })).error).toBeNull();
    visitor = await listen(outsider.db, open);
    await visitor.send("real");
    await expect.poll(() => reader.heard).toEqual(["real"]);
  });

  it("can't be sent by a suspended poet, by a circle poet without a seat, or to a finished jam", async () => {
    const [banned, jam, over] = [await poet(), await start(owner, null), await start(owner, null)];
    for (const p_jam of [jam, over]) await banned.db.rpc("join_jam", { p_jam });
    await admin.from("jams").update({ status: "finished", finished_at: new Date().toISOString() }).eq("id", over);
    await admin.from("profiles").update({ suspended_at: new Date().toISOString() }).eq("id", banned.id);
    const seatless = await poet();
    const { data } = await owner.db.from("circles").select("invite_code").eq("id", circle).single();
    await seatless.db.rpc("join_circle", { p_code: data!.invite_code });

    const quiet = await Promise.all([jam, secret, over].map((id) => listen(friend.db, id)));
    const [suspended, noSeat, late] = await Promise.all([listen(banned.db, jam), listen(seatless.db, secret), listen(owner.db, over)]);
    expect([suspended.joined, noSeat.joined, late.joined]).toEqual([true, true, true]);
    // Allowed ones go last, so when they have arrived the refused ones would have too.
    await suspended.channel.track({ pen: "nobody" });
    await Promise.all([suspended, noSeat, late].map((c) => c.send("refused")));
    const [okOpen, okCircle] = await Promise.all([listen(owner.db, jam), listen(owner.db, secret)]);
    await okOpen.channel.track({ pen: owner.pen });
    await Promise.all([okOpen, okCircle].map((c) => c.send("allowed")));
    await expect.poll(() => quiet.map((q) => q.heard)).toEqual([["allowed"], ["allowed"], []]);
    await expect.poll(() => quiet[0].here()).toEqual([owner.pen]);
  });

  it("stop for a poet who left the circle, once they reconnect", async () => {
    await owner.db.from("circle_members").delete().eq("circle_id", circle).eq("user_id", friend.id);
    expect((await listen(friend.db, secret)).joined).toBe(false);
  });

  it("don't let a private channel with another name through", async () => {
    const names = ["typing:nonsense", `chat:${open}`, `typing:${open}x`];
    const tries = await Promise.all(names.map((topic) => listen(outsider.db, open, { topic })));
    expect(tries.map((t) => t.joined)).toEqual([false, false, false]);
  });

  it("show who sits in a circle's jam only to the circle", async () => {
    const seats = async (db: SupabaseClient) => (await db.from("jam_members").select("user_id").eq("jam_id", secret)).data;
    expect(await seats(owner.db)).toEqual([{ user_id: owner.id }]);
    expect(await seats(outsider.db)).toEqual([]);
    expect(await seats(signedOut)).toEqual([]);
    const { data } = await outsider.db.from("jam_members").select("jam_id").eq("user_id", owner.id);
    const ids = (data ?? []).map((m) => m.jam_id as string);
    expect(ids).toContain(open);
    expect(ids).not.toContain(secret);
    expect((await admin.from("jam_members").select("user_id").eq("jam_id", secret)).data).toHaveLength(1);
  });
});
