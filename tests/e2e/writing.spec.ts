import { addLine, admin, expect, finishPoem, follow, joinJam, must, newId, note, startJam, test } from "./poets";

test.describe.configure({ mode: "parallel" });

const nextLine = "Write the next line…";

test("a haiku has three lines, counts syllables, and takes a line that's off the pattern", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await asha.page.goto("/jams/new");
  await asha.page.getByText("Haiku", { exact: true }).click();
  await asha.page.getByPlaceholder("Open the poem…").fill("rain taps on the roof");
  await expect(asha.page.getByText("5 / 5 syllables (approx.)")).toBeVisible();
  await asha.page.getByRole("button", { name: "Start the jam" }).click();
  await expect(asha.page.getByRole("img", { name: "1 of 3 lines written" })).toBeVisible();
  const jam = asha.page.url().split("/").pop()!;

  await joinJam(ravi, jam);
  await ravi.page.goto(`/jams/${jam}`);
  await expect(ravi.page.getByText("Line 2 should have about 7 syllables.")).toBeVisible();
  await ravi.page.getByPlaceholder(nextLine).fill("tea steam");
  await expect(ravi.page.getByText("2 / 7 syllables (approx.)")).toBeVisible();
  await ravi.page.getByRole("button", { name: "Add line" }).click();
  await expect(ravi.page.getByRole("img", { name: "2 of 3 lines written" })).toBeVisible();
});

test("a ghazal is as long as the couplets chosen for it", async ({ poet }) => {
  const { page } = await poet("asha");
  await page.goto("/jams/new");
  await page.getByText("Ghazal", { exact: true }).click();
  await page.getByLabel("Number of couplets").selectOption({ label: "3 couplets (6 lines)" });
  await page.getByPlaceholder("Open the poem…").fill("the lamps go out tonight");
  await page.getByRole("button", { name: "Start the jam" }).click();
  await expect(page.getByRole("img", { name: "1 of 6 lines written" })).toBeVisible();
});

test("an 18-word line is refused in a quick jam, and 17 words are fine", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await startJam(asha, { title: "Words", form: "quick" });
  await joinJam(ravi, jam);
  const { page } = ravi;
  const words = (n: number) => Array.from({ length: n }, () => "rain").join(" ");
  await page.goto(`/jams/${jam}`);
  await page.getByPlaceholder(nextLine).fill(words(18));
  await expect(page.getByText("18 / 17 words")).toBeVisible();
  await page.getByRole("button", { name: "Add line" }).click();
  await expect(note(page, "a quick jam line can have at most 17 words")).toBeVisible();
  await expect(page.getByRole("img", { name: "1 of 3 lines written" })).toBeVisible();

  await page.getByPlaceholder(nextLine).fill(words(17));
  await page.getByRole("button", { name: "Add line" }).click();
  await expect(page.getByRole("img", { name: "2 of 3 lines written" })).toBeVisible();
});

test("a poet can't write twice in a row, even from a page left open elsewhere", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await startJam(asha, { title: "Turns" });
  await asha.page.goto(`/jams/${jam}`);
  await expect(asha.page.getByText("You wrote the last line. Waiting for another poet…")).toBeVisible();
  await expect(asha.page.getByPlaceholder(nextLine)).toBeHidden();

  await joinJam(ravi, jam);
  // No live connection, so this page doesn't learn that Ravi has written somewhere else.
  await ravi.page.routeWebSocket(/\/realtime\//, () => {});
  await ravi.page.goto(`/jams/${jam}`);
  await addLine(ravi, jam, "written on the laptop");
  await ravi.page.getByPlaceholder(nextLine).fill("and again on the phone");
  await ravi.page.getByRole("button", { name: "Add line" }).click();
  await expect(note(ravi.page, "You already wrote this line")).toBeVisible();
  await expect(ravi.page.getByRole("img", { name: "2 of 4 lines written" })).toBeVisible();
  await expect(ravi.page.getByTestId("poem-card")).toContainText("written on the laptop");
  await expect(ravi.page.getByTestId("poem-card")).not.toContainText("and again on the phone");
});

test("a code works in lower case, a wrong one is refused, and a full jam says so", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const jam = await startJam(asha, { title: "Codes", lines: 2 });
  const { invite_code: code } = await must(asha.db.from("jams").select("invite_code").eq("id", jam).single());
  const enter = async (page: typeof ravi.page, text: string) => {
    await page.goto("/jams");
    await page.getByLabel("Have an invite code?").fill(text);
    await page.getByRole("button", { name: "Join", exact: true }).click();
  };
  await enter(ravi.page, "zzzzzz");
  await expect(note(ravi.page, "no jam with that code")).toBeVisible();
  await enter(ravi.page, code.toLowerCase());
  await expect(ravi.page).toHaveURL(`/jams/${jam}`);
  await expect(ravi.page.getByPlaceholder(nextLine)).toBeVisible();

  await enter(lila.page, code);
  await expect(note(lila.page, "this jam is full")).toBeVisible();
  await lila.page.goto(`/jams/${jam}`);
  await expect(lila.page.getByText("This jam is full.")).toBeVisible();
  await expect(lila.page.getByRole("button", { name: "Join this jam" })).toBeHidden();
});

test("a poet can leave a jam until they write in it", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await startJam(asha, { title: "Leaving" });
  const { page } = ravi;
  await page.goto(`/jams/${jam}`);
  await page.getByRole("button", { name: "Join this jam" }).click();
  await page.getByRole("button", { name: "Leave this jam" }).click();
  await expect(page).toHaveURL("/jams");

  await page.goto(`/jams/${jam}`);
  await page.getByRole("button", { name: "Join this jam" }).click();
  await page.getByPlaceholder(nextLine).fill("I'm staying now");
  await page.getByRole("button", { name: "Add line" }).click();
  await expect(page.getByText("You wrote the last line")).toBeVisible();
  await expect(page.getByRole("button", { name: "Leave this jam" })).toBeHidden();
});

test("an invited friend is told, and the invite opens the jam without taking a seat", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  await follow(asha, ravi);
  const title = `Invite ${newId()}`;
  const jam = await startJam(asha, { title });
  await asha.page.goto(`/jams/${jam}`);
  const choice = asha.page.getByLabel("Choose someone to invite");
  await expect(choice.getByRole("option", { name: ravi.pen })).toBeAttached();
  await expect(choice.getByRole("option", { name: lila.pen })).toHaveCount(0); // a stranger
  await choice.selectOption({ label: ravi.pen });
  await asha.page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(note(asha.page, "Invite sent")).toBeVisible();
  await expect(asha.page.getByRole("heading", { name: "Poets (1/4)" })).toBeVisible();

  await ravi.page.goto("/notifications");
  await ravi.page.getByRole("link", { name: `${asha.pen} invited you to “${title}”` }).click();
  await expect(ravi.page).toHaveURL(`/jams/${jam}`);
  await expect(ravi.page.getByRole("button", { name: "Join this jam" })).toBeVisible();
});

test("a finished poem takes no more lines, and its poets are told", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const title = `Done ${newId()}`;
  const jam = await finishPoem([asha, ravi], { title });
  await asha.page.goto("/notifications");
  await asha.page.getByRole("link", { name: `“${title}” is finished and published` }).click();
  await expect(asha.page).toHaveURL(`/jams/${jam}`);
  await expect(asha.page.getByRole("button", { name: /^Like/ })).toBeVisible();
  await expect(asha.page.getByPlaceholder(nextLine)).toBeHidden();
  await expect(asha.page.getByLabel("Invite code")).toBeHidden();
});

test("a line with an unkind word isn't added, and an innocent one that contains it is", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await startJam(asha, { title: "Kind" });
  await joinJam(ravi, jam);
  const { page } = ravi;
  await page.goto(`/jams/${jam}`);
  await page.getByPlaceholder(nextLine).fill("oh shit, the rain");
  await page.getByRole("button", { name: "Add line" }).click();
  await expect(note(page, "Please keep it kind. Try different words.")).toBeVisible();
  await expect(page.getByRole("img", { name: "1 of 4 lines written" })).toBeVisible();
  await page.getByPlaceholder(nextLine).fill("the ships of Scunthorpe");
  await page.getByRole("button", { name: "Add line" }).click();
  await expect(page.getByRole("img", { name: "2 of 4 lines written" })).toBeVisible();
});

test("today's prompt opens a new jam with the prompt filled in, and others find that jam first", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  await asha.page.goto("/feed");
  const strip = asha.page.getByRole("region", { name: "Today's prompt" }).getByRole("link").first();
  const prompt = (await strip.innerText()).replace("Today's prompt: ", "").trim();
  await strip.click();
  await expect(asha.page.getByLabel("Prompt for others (optional)")).toHaveValue(prompt);
  const title = `Prompt ${newId()}`;
  await asha.page.getByLabel("Title (optional)").fill(title);
  await asha.page.getByRole("button", { name: "Start the jam" }).click();
  await expect(asha.page).toHaveURL(/\/jams\/[0-9a-f-]{36}$/);

  await ravi.page.goto("/feed");
  await ravi.page.getByRole("link", { name: /open jams? (is|are) writing about this/ }).click();
  await expect(ravi.page.locator("#today").getByRole("link", { name: new RegExp(title) })).toBeVisible();
});

test("only the poet who started a jam can change its photo", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await startJam(asha, { title: "Photo" });
  await joinJam(ravi, jam);
  await asha.page.goto(`/jams/${jam}`);
  await asha.page.getByLabel("Photo for the poem").setInputFiles("tests/e2e/fixtures/dusk.jpg");
  await expect(asha.page.locator(".poem-photo")).toBeVisible();
  await ravi.page.goto(`/jams/${jam}`);
  await expect(ravi.page.locator(".poem-photo")).toBeVisible();
  await expect(ravi.page.getByLabel("Photo for the poem")).toBeHidden();
  await asha.page.getByRole("button", { name: "Remove photo" }).click();
  await expect(asha.page.locator(".poem-photo")).toBeHidden();
  expect((await must(admin.from("jams").select("photo_path").eq("id", jam).single())).photo_path).toBeNull();
});
