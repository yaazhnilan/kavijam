import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { FORMS, LANGUAGES, languageName } from "@/lib/forms";
import { deleteAccount, updateExtras, updatePrivacy, updateProfile } from "@/app/actions/profile";
import { isPlus, paymentsReady } from "@/lib/pay";
import { openPayouts, startPayouts } from "@/app/actions/pay";
import { signOut } from "@/app/actions/auth";
import { unblock } from "@/app/actions/social";
import { SubmitButton } from "@/components/SubmitButton";
import { PeopleList } from "@/components/PeopleList";
import { Avatar } from "@/components/Avatar";
import type { MiniProfile } from "@/lib/types";

import { InstallCard } from "@/components/InstallApp";
import { PushToggle } from "@/components/PushToggle";

export const metadata = { title: "Settings" };

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="card space-y-4 p-4 sm:p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function Settings() {
  const { supabase, user, profile: p } = await requireProfile();
  const [{ data: blockedRows }, { count: pendingCount }] = await Promise.all([
    supabase.from("blocks").select("blocked:profiles!blocks_blocked_id_fkey(id, pen_name, display_name, avatar_url)").eq("blocker_id", p.id),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", p.id).eq("status", "pending"),
  ]);
  const plus = isPlus(p);
  const { data: payout } = await supabase.from("payout_accounts").select("charges_enabled").eq("user_id", p.id).maybeSingle();
  const blocked = (blockedRows ?? []).map((r) => r.blocked as unknown as MiniProfile);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Section title="Profile" id="profile">
        <form action={updateProfile} className="space-y-4" encType="multipart/form-data">
          <div className="flex items-center gap-4">
            <Avatar profile={p} size={64} />
            <div className="min-w-0 flex-1 space-y-1">
              <label className="label" htmlFor="avatar">Profile photo</label>
              <input id="avatar" name="avatar" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full min-w-0 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-paper-2 file:px-3 file:py-1.5 file:font-semibold file:text-ink" />
              {p.avatar_url && (
                <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" name="remove_avatar" /> Remove photo</label>
              )}
            </div>
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="cover">Cover image</label>
            <input id="cover" name="cover" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full min-w-0 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-paper-2 file:px-3 file:py-1.5 file:font-semibold file:text-ink" />
            {p.cover_url && (
              <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" name="remove_cover" /> Remove cover</label>
            )}
            <p className="text-xs text-muted">PNG, JPEG or WebP, up to 2 MB.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pen_name">Pen name</label>
              <input id="pen_name" name="pen_name" className="field" defaultValue={p.pen_name} required pattern="[a-z0-9_]{3,20}" maxLength={20} autoCapitalize="none" />
            </div>
            <div>
              <label className="label" htmlFor="display_name">Display name</label>
              <input id="display_name" name="display_name" className="field" defaultValue={p.display_name ?? ""} maxLength={50} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="bio">Bio</label>
            <textarea id="bio" name="bio" className="field" rows={3} maxLength={160} defaultValue={p.bio ?? ""} placeholder="A line about you, up to 160 characters" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="city">City</label>
              <input id="city" name="city" className="field" maxLength={60} defaultValue={p.city ?? ""} placeholder="Chennai" />
            </div>
            <div>
              <label className="label" htmlFor="link_url">Link</label>
              <input id="link_url" name="link_url" className="field" maxLength={200} defaultValue={p.link_url ?? ""} placeholder="https://…" inputMode="url" />
            </div>
          </div>
          <fieldset>
            <legend className="label">Languages I write in</legend>
            <div className="flex flex-wrap gap-3 text-sm">
              {[...Object.keys(LANGUAGES).filter((id) => id !== "mixed"), ...p.languages.filter((id) => !(id in LANGUAGES))].map((id) => [id, languageName(id)]).map(([id, name]) => (
                <label key={id} className="flex items-center gap-2">
                  <input type="checkbox" name="languages" value={id} defaultChecked={p.languages.includes(id)} /> {name}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Favourite forms</legend>
            <div className="flex flex-wrap gap-3 text-sm">
              {Object.values(FORMS).map((f) => (
                <label key={f.id} className="flex items-center gap-2">
                  <input type="checkbox" name="favourite_forms" value={f.id} defaultChecked={p.favourite_forms.includes(f.id)} /> {f.name}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-xs text-muted">Pin up to 3 poems from the Pin button on any finished poem you wrote in.</p>
          <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
        </form>
      </Section>

      <Section title="Look and prints" id="extras">
        <form action={updateExtras} className="space-y-4">
          {!plus && (
            <p className="text-sm text-ink-soft">
              Themes and poem fonts come with <Link href="/plus" className="underline">Kavijam Plus</Link>.
            </p>
          )}
          <fieldset disabled={!plus} className="grid gap-4 disabled:opacity-60 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="theme">Theme</label>
              <select id="theme" name="theme" defaultValue={p.theme} className="field">
                <option value="classic">Classic (marigold)</option>
                <option value="dusk">Dusk (coral)</option>
                <option value="forest">Forest (green)</option>
                <option value="rose">Rose (pink)</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="poem_font">Poem font</label>
              <select id="poem_font" name="poem_font" defaultValue={p.poem_font} className="field">
                <option value="classic">Classic</option>
                <option value="book">Book</option>
                <option value="plain">Plain</option>
              </select>
            </div>
          </fieldset>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="allow_prints" defaultChecked={p.allow_prints} className="mt-1" />
            <span>
              <span className="block font-medium">Allow prints of poems I wrote in</span>
              <span className="block text-sm text-muted">Readers can order a poem as a card or poster only if every poet in it allows this. Every poet is credited on the print.</span>
            </span>
          </label>
          <SubmitButton pendingText="Saving…">Save</SubmitButton>
        </form>
      </Section>

      <Section title="Tips and purchases" id="money">
        <p className="text-sm text-ink-soft">
          Readers can send you tips. Tips are paid out to your own Stripe account; Kavijam keeps 10%. Stripe will ask for your details and bank account. Payouts work in the countries Stripe supports.
        </p>
        {!paymentsReady() ? (
          <p className="text-sm text-muted">Payments aren&apos;t switched on yet.</p>
        ) : payout?.charges_enabled ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">Tips are on</span>
            <form action={openPayouts}><SubmitButton className="btn btn-ghost" pendingText="Opening…">See payouts</SubmitButton></form>
          </div>
        ) : (
          <form action={startPayouts}>
            <SubmitButton pendingText="Opening Stripe…">{payout ? "Finish setting up tips" : "Set up tips"}</SubmitButton>
          </form>
        )}
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/purchases" className="underline">Your purchases and tips</Link>
          <Link href="/plus" className="underline">{plus ? "Your Plus subscription" : "Kavijam Plus"}</Link>
          <Link href={`/book/${new Date().getFullYear()}`} className="underline">Your yearly book</Link>
        </div>
      </Section>

      <Section title="Privacy" id="privacy">
        <form action={updatePrivacy} className="space-y-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="is_private" defaultChecked={p.is_private} className="mt-1" />
            <span>
              <span className="block font-medium">Private account</span>
              <span className="block text-sm text-muted">People must request to follow you before they see your poems and lists. Turning this off accepts pending requests.</span>
            </span>
          </label>
          <fieldset className="space-y-2">
            <legend className="font-medium">Who can message you</legend>
            {[
              ["everyone", "Everyone", "People you don't follow land in your message requests."],
              ["following", "Only people I follow", ""],
              ["nobody", "No one", ""],
            ].map(([value, label, hint]) => (
              <label key={value} className="flex items-start gap-3 text-sm">
                <input type="radio" name="dm_policy" value={value} defaultChecked={p.dm_policy === value} className="mt-1" />
                <span>
                  {label}
                  {hint && <span className="block text-muted">{hint}</span>}
                </span>
              </label>
            ))}
          </fieldset>
          <SubmitButton pendingText="Saving…">Save privacy</SubmitButton>
        </form>
        <Link href="/requests" className="block text-sm underline">
          Follow requests{pendingCount ? ` (${pendingCount})` : ""}
        </Link>
      </Section>

      <Section title="Blocked poets" id="blocked">
        <PeopleList
          people={blocked}
          empty="You haven't blocked anyone."
          action={(b) => (
            <form action={unblock}>
              <input type="hidden" name="user_id" value={b.id} />
              <SubmitButton className="btn btn-ghost px-3 py-1 text-sm">Unblock</SubmitButton>
            </form>
          )}
        />
      </Section>

      <Section title="App" id="app">
        <p className="text-sm text-ink-soft">Install Kavijam on your phone to open it from your home screen, full screen, like any other app.</p>
        <InstallCard />
        <PushToggle />
      </Section>

      <Section title="Account" id="account">
        <p className="text-sm">
          Signed in as <strong>{user.email}</strong>
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/reset-password" className="btn btn-ghost">Change password</Link>
          <a href="/api/export" className="btn btn-ghost" download>Download my data</a>
          <form action={signOut}>
            <SubmitButton className="btn btn-ghost">Sign out</SubmitButton>
          </form>
          {p.is_admin && <Link href="/admin" className="btn btn-ghost">Admin</Link>}
        </div>
        <details className="space-y-3">
          <summary className="cursor-pointer text-sm text-danger">Delete my account</summary>
          <form action={deleteAccount} className="mt-3 space-y-2">
            <p className="text-sm text-ink-soft">This removes your profile, follows and messages. Lines you wrote in shared poems stay, credited to &quot;former poet&quot;. This can&apos;t be undone.</p>
            <label className="label" htmlFor="confirm">Type your pen name ({p.pen_name}) to confirm</label>
            <input id="confirm" name="confirm" className="field" autoComplete="off" required />
            <SubmitButton className="btn btn-danger" pendingText="Deleting…">Delete account forever</SubmitButton>
          </form>
        </details>
        <p className="text-xs text-muted">
          <Link href="/privacy" className="underline">Privacy policy</Link> · <Link href="/terms" className="underline">Terms</Link>
        </p>
      </Section>
    </div>
  );
}
