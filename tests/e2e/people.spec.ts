import { expect, finishPoem, follow, missingPage, must, newId, note, poemCard, test, type Poet } from "./poets";

test.describe.configure({ mode: "parallel" });

test("editing a profile changes what others see, and a bare link becomes https", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const { page } = asha;
  const pen = `new_${newId()}`;
  await page.goto(`/u/${asha.pen}`);
  await page.getByRole("link", { name: "Edit profile" }).click();
  await page.getByLabel("Pen name", { exact: true }).fill(pen);
  await page.getByLabel("Display name").fill("Asha Rao");
  await page.getByLabel("Bio").fill("Writes at bus stops");
  await page.getByLabel("City").fill("Chennai");
  await page.getByLabel("Link", { exact: true }).fill("asha.example/poems");
  await page.getByLabel("Haiku").check();
  await page.getByLabel("Profile photo").setInputFiles("tests/e2e/fixtures/dusk.jpg");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page).toHaveURL(`/u/${pen}`);

  await ravi.page.goto(`/u/${pen}`);
  await expect(ravi.page.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
  for (const text of ["Writes at bus stops", "Chennai", "♥ Haiku"]) await expect(ravi.page.getByText(text)).toBeVisible();
  await expect(ravi.page.getByRole("link", { name: "asha.example/poems" })).toHaveAttribute("href", "https://asha.example/poems");
  await ravi.page.goto(`/u/${asha.pen}`);
  await expect(missingPage(ravi.page)).toBeVisible();
});

test("a pen name another poet has is refused", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await asha.page.goto("/settings");
  await asha.page.getByLabel("Pen name", { exact: true }).fill(ravi.pen);
  await asha.page.getByRole("button", { name: "Save profile" }).click();
  await expect(note(asha.page, "That pen name is taken")).toBeVisible();
});

for (const megabytes of [3, 5]) {
  test(`a ${megabytes} MB profile photo is refused, with the 2 MB limit`, async ({ poet }) => {
    const { page, db, id } = await poet("asha");
    await page.goto("/settings");
    await page.getByLabel("Profile photo").setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(megabytes * 1024 * 1024 + 1) });
    await expect(page.getByRole("alert").getByText("Images must be under 2 MB")).toBeVisible();
    // The rest of the form still saves, without the photo
    await page.getByLabel("City").fill("Chennai");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Chennai")).toBeVisible();
    expect((await must(db.from("profiles").select("avatar_url").eq("id", id).single())).avatar_url).toBeNull();
  });
}

test("three poems can be pinned, and a fourth has to wait", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const id = newId();
  const poems: string[] = [];
  for (const n of [1, 2, 3, 4]) poems.push(await finishPoem([asha, ravi], { title: `Pin ${id} ${n}` }));
  const { page } = asha;
  for (const jam of poems.slice(0, 3)) {
    await page.goto(`/jams/${jam}`);
    await page.getByRole("button", { name: "Pin on your profile", exact: true }).click();
    await expect(page.getByRole("button", { name: "Unpin on your profile" })).toBeVisible();
  }
  await page.goto(`/jams/${poems[3]}`);
  await page.getByRole("button", { name: "Pin on your profile", exact: true }).click();
  await expect(note(page, "You can pin up to 3 poems. Unpin one first.")).toBeVisible();

  await ravi.page.goto(`/u/${asha.pen}`);
  const pinned = ravi.page.locator("section").filter({ has: ravi.page.getByRole("heading", { name: "Pinned" }) }).last();
  await expect(pinned.getByTestId("poem-card")).toHaveCount(3);
  await expect(poemCard(ravi.page, `Pin ${id} 4`)).toHaveCount(1);
});

test("a private account shows its poems only after accepting a follow request", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha", { profile: { is_private: true } }), await poet("ravi"), await poet("lila")];
  const title = `Private ${newId()}`;
  const jam = await finishPoem([asha, ravi], { title });

  await lila.page.goto(`/u/${asha.pen}`);
  await expect(lila.page.getByText("This account is private.")).toBeVisible();
  await expect(lila.page.getByTestId("poem-card")).toHaveCount(0);
  await lila.page.goto(`/u/${asha.pen}/followers`);
  await expect(lila.page.getByText("This account is private.")).toBeVisible();
  // The poem belongs to Ravi too, so it stays public at its own address
  await lila.page.goto(`/jams/${jam}`);
  await expect(poemCard(lila.page, title)).toBeVisible();

  await lila.page.goto(`/u/${asha.pen}`);
  await lila.page.getByRole("button", { name: "Request to follow" }).click();
  await expect(note(lila.page, "Follow request sent")).toBeVisible();
  await expect(lila.page.getByRole("button", { name: "Requested" })).toBeVisible();
  await expect(lila.page.getByText("This account is private.")).toBeVisible();

  await asha.page.goto("/notifications");
  await expect(asha.page.getByText(`${lila.pen} asked to follow you`)).toBeVisible();
  await asha.page.goto("/requests");
  await asha.page.getByRole("button", { name: "Accept" }).click();
  await expect(asha.page.getByText("No pending requests.")).toBeVisible();

  await lila.page.goto("/notifications");
  await lila.page.getByRole("link", { name: `${asha.pen} accepted your follow request` }).click();
  await expect(poemCard(lila.page, title)).toBeVisible();
});

test("making an account public accepts the requests that were waiting", async ({ poet }) => {
  const [asha, lila] = [await poet("asha", { profile: { is_private: true } }), await poet("lila")];
  await follow(lila, asha);
  const { page } = asha;
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Follow requests (1)" })).toBeVisible();
  await page.getByLabel(/Private account/).uncheck();
  await page.getByRole("button", { name: "Save privacy" }).click();
  await expect(note(page, "Privacy settings saved")).toBeVisible();
  await page.goto(`/u/${asha.pen}/followers`);
  await expect(page.getByRole("link", { name: new RegExp(lila.pen) })).toBeVisible();
});

test("blocking ends follows, and keeps the two apart until it is undone", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await follow(asha, ravi);
  await follow(ravi, asha);
  await asha.page.goto(`/u/${ravi.pen}`);
  await asha.page.getByRole("main").getByText("Block", { exact: true }).first().click();
  await asha.page.getByRole("button", { name: "Block" }).click();
  await expect(note(asha.page, /^Blocked\./)).toBeVisible();
  await expect(asha.page.getByRole("button", { name: "Unblock" })).toBeVisible();

  const { page } = ravi;
  await page.goto(`/u/${asha.pen}`);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(note(page, "you cannot follow this person")).toBeVisible();
  await page.goto(`/u/${asha.pen}`);
  await page.getByRole("button", { name: "Message" }).click();
  await expect(note(page, "you cannot message this person")).toBeVisible();
  await page.goto(`/search?q=${asha.pen}`);
  await expect(page.getByText(`No poets match “${asha.pen}”.`)).toBeVisible();

  await asha.page.goto("/settings#blocked");
  await asha.page.getByRole("button", { name: "Unblock" }).click();
  await expect(note(asha.page, "Unblocked")).toBeVisible();
  await expect(asha.page.getByText("You haven't blocked anyone.")).toBeVisible();
  await page.goto(`/u/${asha.pen}`);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(page.getByRole("button", { name: "Following" })).toBeVisible();
});

const openChat = async (from: Poet, to: Poet) => {
  await from.page.goto(`/u/${to.pen}`);
  await from.page.getByRole("button", { name: "Message" }).click();
  await expect(from.page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  return new URL(from.page.url()).pathname;
};
const say = async (who: Poet, text: string) => {
  await who.page.getByRole("textbox", { name: "Message" }).fill(text);
  await who.page.getByRole("button", { name: "Send" }).click();
  await expect(who.page.getByTestId("chat-messages").getByText(text)).toBeVisible();
};

test("a poet chooses who can message them", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const choose = async (who: string) => {
    await asha.page.goto("/settings#privacy");
    await asha.page.getByRole("radio", { name: who }).check();
    await asha.page.getByRole("button", { name: "Save privacy" }).click();
    await expect(note(asha.page, "Privacy settings saved")).toBeVisible();
    await ravi.page.goto(`/u/${asha.pen}`);
    await expect(ravi.page.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
  };
  const button = ravi.page.getByRole("button", { name: "Message" });
  await choose("No one");
  await expect(button).toBeHidden();
  await choose("Only people I follow");
  await expect(button).toBeHidden();
  await follow(asha, ravi);
  await ravi.page.reload();
  await expect(button).toBeVisible();
});

test("a declined message request deletes the chat, and nobody else can open it", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const chat = await openChat(ravi, asha);
  await say(ravi, "hello from a stranger");
  await lila.page.goto(chat);
  await expect(missingPage(lila.page)).toBeVisible();

  const { page } = asha;
  await page.goto("/messages");
  await expect(page.getByText("No chats yet.")).toBeVisible();
  await page.getByRole("link", { name: "Requests (1)" }).click();
  await page.getByRole("link", { name: /hello from a stranger/ }).click();
  await expect(page.getByText("Accept the request to reply.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message" })).toBeHidden();
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.getByText("No message requests.")).toBeVisible();
  await ravi.page.goto(chat);
  await expect(missingPage(ravi.page)).toBeVisible();
});

test("many messages make one notice, and a muted chat makes none", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await follow(asha, ravi); // so the chat isn't a request
  const chat = await openChat(ravi, asha);
  for (const text of ["one", "two", "three"]) await say(ravi, text);
  const { page } = asha;
  const notices = page.getByRole("main").getByText(`${ravi.pen} sent you a message`);
  await page.goto("/notifications");
  await expect(notices).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Messages, 1 unread" })).toBeVisible();

  await notices.click();
  await expect(page.getByTestId("chat-messages").getByText("three")).toBeVisible();
  await page.getByRole("button", { name: "Mute" }).click();
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
  await page.goto("/feed");
  await ravi.page.goto(chat);
  await say(ravi, "four");
  await page.goto("/notifications");
  await expect(notices).toHaveCount(1); // still just the first one
  expect(await must(asha.db.from("notifications").select("id").eq("type", "message").is("read_at", null))).toEqual([]);
});

test("a poem sent in a chat opens from the conversation", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await follow(asha, ravi);
  const title = `Sent ${newId()}`;
  const jam = await finishPoem([asha, ravi], { title });
  const chat = await openChat(ravi, asha);
  await say(ravi, "look at this one");
  await ravi.page.goto(`/jams/${jam}`);
  await ravi.page.getByLabel("Share in a chat").selectOption({ label: `Send to ${asha.pen}` });
  await ravi.page.locator("form").filter({ has: ravi.page.getByLabel("Share in a chat") }).getByRole("button", { name: "Share" }).click();
  await expect(ravi.page).toHaveURL(chat);
  await asha.page.goto(chat);
  await asha.page.getByTestId("chat-messages").getByRole("link", { name: title }).click();
  await expect(asha.page).toHaveURL(`/jams/${jam}`);
});
