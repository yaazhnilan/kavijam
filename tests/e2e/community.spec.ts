import { expect, finishPoem, joinCircle, missingPage, must, newId, note, poemCard, startCircle, startJam, test } from "./poets";

test.describe.configure({ mode: "parallel" });

test("a comment rings the bell live, links a mention, and only its writer or the poets can delete it", async ({ poet }) => {
  const [asha, ravi, lila, omar] = [await poet("asha"), await poet("ravi"), await poet("lila"), await poet("omar")];
  const title = `Talk ${newId()}`;
  const jam = await finishPoem([asha, ravi], { title });
  await asha.page.goto("/notifications"); // reads what came before
  await asha.page.goto("/jams");
  await expect(asha.page.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
  await asha.page.waitForTimeout(1500); // let the live connection settle

  await lila.page.goto(`/jams/${jam}`);
  await lila.page.getByLabel("Add a comment").fill(`@${omar.pen.toUpperCase()} you'd love this`);
  await lila.page.getByRole("button", { name: "Post" }).click();
  await expect(lila.page.getByRole("link", { name: new RegExp(`@${omar.pen}`, "i") })).toHaveAttribute("href", `/u/${omar.pen}`);
  await expect(asha.page.getByRole("link", { name: "Notifications 1 unread" })).toBeVisible({ timeout: 15_000 });

  await omar.page.goto("/notifications");
  await omar.page.getByRole("link", { name: `${lila.pen} mentioned you in “${title}”` }).click();
  const comment = omar.page.getByRole("listitem").filter({ hasText: "you'd love this" });
  await expect(comment).toBeVisible();
  await expect(comment.getByRole("button", { name: "Delete comment" })).toBeHidden(); // a passer-by
  await lila.page.reload();
  await expect(lila.page.getByRole("button", { name: "Delete comment" })).toBeVisible(); // its writer

  await asha.page.goto(`/jams/${jam}`); // a poet of the poem
  await asha.page.getByRole("button", { name: "Delete comment" }).click();
  await expect(note(asha.page, "Comment deleted")).toBeVisible();
  await expect(asha.page.getByText("No comments yet.")).toBeVisible();
  await expect(comment).toBeHidden({ timeout: 15_000 });
});

test("a comment by someone I blocked isn't shown to me", async ({ poet }) => {
  const [asha, ravi, lila, omar] = [await poet("asha"), await poet("ravi"), await poet("lila"), await poet("omar")];
  const jam = await finishPoem([asha, ravi], { title: "Quiet" });
  await must(lila.db.from("comments").insert({ jam_id: jam, author_id: lila.id, body: "a comment from lila" }).select("id"));
  await must(omar.db.from("blocks").insert({ blocker_id: omar.id, blocked_id: lila.id }).select("blocked_id"));
  await ravi.page.goto(`/jams/${jam}`);
  await expect(ravi.page.getByText("a comment from lila")).toBeVisible();
  await omar.page.goto(`/jams/${jam}`);
  await expect(omar.page.getByLabel("Add a comment")).toBeVisible();
  await expect(omar.page.getByText("a comment from lila")).toBeHidden();
});

test("a ninth comment in a minute has to wait", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const jam = await finishPoem([asha, ravi], { title: "Fast" });
  for (let i = 1; i <= 8; i++) await must(asha.db.from("comments").insert({ jam_id: jam, author_id: asha.id, body: `comment ${i}` }).select("id"));
  await asha.page.goto(`/jams/${jam}`);
  await asha.page.getByLabel("Add a comment").fill("comment 9");
  await asha.page.getByRole("button", { name: "Post" }).click();
  await expect(note(asha.page, "You're commenting very fast. Wait a minute and try again.")).toBeVisible();
  await asha.page.reload();
  await expect(asha.page.getByRole("heading", { name: "Comments (8)" })).toBeVisible();
});

test("a circle and its jams are closed to outsiders and to poets who were removed", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const name = `Owls ${newId()}`;
  const circle = await startCircle(asha, name);
  const { page } = ravi;
  await page.goto("/circles");
  await page.getByLabel("Have a circle code?").fill(circle.code.toLowerCase());
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  const title = `Night ${newId()}`;
  const jam = await startJam(asha, { title, line: "only for owls", circle: circle.id });
  await page.goto("/notifications");
  await page.getByRole("link", { name: `${asha.pen} started “${title}” in your circle` }).click();
  await expect(page.getByText("only for owls")).toBeVisible();
  await expect(page.getByRole("button", { name: "Leave this circle" })).toBeHidden(); // that's on the circle's page

  for (const path of [`/circles/${circle.id}`, `/jams/${jam}`]) {
    await lila.page.goto(path);
    await expect(missingPage(lila.page)).toBeVisible();
  }
  await lila.page.goto("/jams");
  await expect(lila.page.getByRole("heading", { name: "Jams", exact: true })).toBeVisible();
  await expect(lila.page.getByText(title)).toBeHidden();

  await asha.page.goto(`/circles/${circle.id}`);
  await expect(asha.page.getByRole("button", { name: "Leave this circle" })).toBeHidden(); // the owner stays
  await asha.page.getByRole("button", { name: `Remove ${ravi.pen}` }).click();
  await expect(note(asha.page, "Removed from the circle")).toBeVisible();
  for (const path of [`/circles/${circle.id}`, `/jams/${jam}`]) {
    await page.goto(path);
    await expect(missingPage(page)).toBeVisible();
  }
});

test("a member can leave a circle, and its owner can delete it after ticking the box", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const name = `Brief ${newId()}`;
  const circle = await startCircle(asha, name);
  await joinCircle(ravi, circle.code);
  await ravi.page.goto(`/circles/${circle.id}`);
  await ravi.page.getByRole("button", { name: "Leave this circle" }).click();
  await expect(ravi.page).toHaveURL("/circles");
  await expect(ravi.page.getByText("You're not in a circle yet.")).toBeVisible();

  const { page } = asha;
  await page.goto(`/circles/${circle.id}`);
  await page.getByRole("button", { name: "Delete circle" }).click();
  await expect(note(page, "Tick the box to confirm")).toBeVisible();
  await page.getByLabel(/Delete this circle, its chat and its jams/).check();
  await page.getByRole("button", { name: "Delete circle" }).click();
  await expect(page).toHaveURL("/circles");
  await expect(page.getByText(name)).toBeHidden();
});

test("a third circle needs Plus, and Plus unlocks themes", async ({ poet }) => {
  const free = await poet("free");
  const plus = await poet("plus", { server: { plus_until: new Date(Date.now() + 86_400_000).toISOString() } });
  for (const p of [free, plus]) {
    await startCircle(p, "One");
    await startCircle(p, "Two");
    await p.page.goto("/circles");
    await p.page.getByLabel("Name").fill("Three");
    await p.page.getByRole("button", { name: "Start the circle" }).click();
  }
  await expect(note(free.page, "You can start 2 circles for free. Kavijam Plus lets you start as many as you like.")).toBeVisible();
  await expect(plus.page.getByRole("heading", { name: "Three" })).toBeVisible();

  await plus.page.goto("/settings#extras");
  await plus.page.getByLabel("Theme").selectOption("dusk");
  await plus.page.locator("#extras").getByRole("button", { name: "Save" }).click();
  await expect(plus.page.locator(".themed")).toHaveAttribute("data-theme", "dusk");
  await plus.page.goto("/plus");
  await expect(plus.page.getByText("You have Plus. Thank you!")).toBeVisible();
});

test("one poet turning prints off stops prints of the poem for everyone", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const jam = await finishPoem([asha, ravi], { title: "Prints" });
  await lila.page.goto(`/jams/${jam}/print`);
  await expect(lila.page.getByText("Choose a print")).toBeVisible();
  await expect(lila.page.getByRole("button", { name: "Continue to payment" })).toBeDisabled(); // payments are off here
  await expect(lila.page.getByText("Payments aren't switched on yet.")).toBeVisible();

  await ravi.page.goto("/settings#extras");
  await ravi.page.getByLabel(/Allow prints of poems I wrote in/).uncheck();
  await ravi.page.locator("#extras").getByRole("button", { name: "Save" }).click();
  await expect(note(ravi.page, "Saved")).toBeVisible();
  await lila.page.reload();
  await expect(lila.page.getByText("one of its poets has turned prints off")).toBeVisible();
  await expect(lila.page.getByRole("button", { name: "Continue to payment" })).toBeHidden();
});

test("a reported line reaches the moderators, who can remove it, and suspend and restore its writer", async ({ poet }) => {
  const [asha, ravi, lila] = [await poet("asha"), await poet("ravi"), await poet("lila")];
  const mod = await poet("mod", { server: { is_admin: true } });
  const jam = await finishPoem([asha, ravi], { title: "Reported", line: `buy my pills ${newId()}` });
  await lila.page.goto(`/jams/${jam}`);
  await lila.page.getByText("Report line 1").click();
  const reason = `spam ${newId()}`;
  await lila.page.getByLabel("What's wrong?").filter({ visible: true }).fill(reason);
  await lila.page.getByRole("button", { name: "Send report" }).filter({ visible: true }).click();
  await expect(note(lila.page, "Thanks. Our moderators will take a look.")).toBeVisible();

  await asha.page.goto("/admin");
  await expect(missingPage(asha.page)).toBeVisible();

  const { page } = mod;
  const report = page.getByRole("listitem").filter({ hasText: reason });
  await page.goto("/admin");
  await expect(report).toContainText(`by @${lila.pen}`);
  await report.getByRole("button", { name: "Remove line" }).click();
  await expect(note(page, "Removed")).toBeVisible();
  await report.getByRole("button", { name: "Suspend account" }).click();
  await expect(note(page, "Account suspended")).toBeVisible();

  // The suspended poet can read, and can't write
  await asha.page.goto(`/jams/${jam}`);
  await expect(asha.page.getByText("[removed by moderator]")).toBeVisible();
  await expect(asha.page.getByText("Your account is suspended. You can read, but not write, follow or message.")).toBeVisible();
  await asha.page.getByLabel("Add a comment").fill("let me back in");
  await asha.page.getByRole("button", { name: "Post" }).click();
  await expect(note(asha.page, "You can't do that")).toBeVisible();

  await report.getByRole("button", { name: "Restore account" }).click();
  await expect(note(page, "Account restored")).toBeVisible();
  await report.getByRole("button", { name: "Mark resolved" }).click();
  await expect(report).toBeHidden();
  await page.getByRole("link", { name: "Closed" }).click();
  await expect(report).toContainText("resolved");
  await asha.page.goto(`/jams/${jam}`);
  await expect(asha.page.getByLabel("Add a comment")).toBeVisible();
  await expect(asha.page.getByText("Your account is suspended.")).toBeHidden();
});

test("an editors' pick leads the feed, tells its poets, and can be undone", async ({ poet }) => {
  const [asha, ravi] = [await poet("asha"), await poet("ravi")];
  const mod = await poet("mod", { server: { is_admin: true } });
  const title = `Pick ${newId()}`;
  const jam = await finishPoem([asha, ravi], { title });
  await asha.page.goto(`/jams/${jam}`);
  await expect(poemCard(asha.page, title)).toBeVisible();
  await expect(asha.page.getByRole("button", { name: "Add to editors' picks" })).toBeHidden();

  await mod.page.goto(`/jams/${jam}`);
  await mod.page.getByRole("button", { name: "Add to editors' picks" }).click();
  await expect(note(mod.page, "Added to editors' picks")).toBeVisible();
  const picks = asha.page.getByRole("region", { name: "Editors' picks" });
  await asha.page.goto("/feed");
  await expect(picks.getByRole("link", { name: new RegExp(title) })).toBeVisible();
  await asha.page.goto("/notifications");
  await expect(asha.page.getByText(`“${title}” is an editors' pick`)).toBeVisible();

  await mod.page.getByRole("button", { name: "Remove from editors' picks" }).click();
  await expect(note(mod.page, "Removed from editors' picks")).toBeVisible();
  await asha.page.goto("/feed");
  await expect(asha.page.getByRole("button", { name: "Refresh feed" })).toBeVisible();
  await expect(picks.getByRole("link", { name: new RegExp(title) })).toBeHidden();
});

test("a jam started for the weekly challenge is entered, and circle jams don't count", async ({ poet }) => {
  const asha = await poet("asha");
  const { page } = asha;
  await page.goto("/jams/new?challenge=1");
  await expect(page.getByLabel("Prompt for others (optional)")).toHaveAttribute("readonly", "");
  await page.getByPlaceholder("Open the poem…").fill("a stranger on the last train");
  await page.getByRole("button", { name: "Start the jam" }).click();
  await expect(page.getByRole("link", { name: /^Weekly challenge:/ })).toBeVisible();

  // Not even when the link asks for both
  const circle = await startCircle(asha, "Challengers");
  await page.goto(`/jams/new?challenge=1&circle=${circle.id}`);
  await page.getByPlaceholder("Open the poem…").fill("a stranger in the circle");
  await page.getByRole("button", { name: "Start the jam" }).click();
  await expect(page.getByRole("link", { name: /^Circle: Challengers/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Weekly challenge:/ })).toBeHidden();
});
