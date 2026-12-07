import { badgeName } from "./rewards";

/** Shared wording for notifications (the in-app list and push notifications). */
export type Notice = {
  type: "follow" | "follow_request" | "follow_accepted" | "message" | "jam_invite" | "jam_finished" | "jam_line" | "comment" | "mention" | "pick" | "badge" | "circle_jam" | "tip" | "order";
  detail?: string | null;
  jam_id: string | null;
  conversation_id: string | null;
  actor: { pen_name: string } | null;
  jam: { title: string | null; form: string } | null;
};

export function describe(n: Notice): { text: string; href: string } {
  const who = n.actor?.pen_name ?? "Someone";
  const jamName = n.jam?.title ? `“${n.jam.title}”` : `a ${n.jam?.form ?? "jam"}`;
  switch (n.type) {
    case "follow":
      return { text: `${who} started following you`, href: n.actor ? `/u/${n.actor.pen_name}` : "#" };
    case "follow_request":
      return { text: `${who} asked to follow you`, href: "/requests" };
    case "follow_accepted":
      return { text: `${who} accepted your follow request`, href: n.actor ? `/u/${n.actor.pen_name}` : "#" };
    case "message":
      return { text: `${who} sent you a message`, href: `/messages/${n.conversation_id}` };
    case "jam_invite":
      return { text: `${who} invited you to ${jamName}`, href: `/jams/${n.jam_id}` };
    case "jam_line":
      return { text: `${who} added a line to ${jamName}. Your turn?`, href: `/jams/${n.jam_id}` };
    case "comment":
      return { text: `${who} commented on ${jamName}`, href: `/jams/${n.jam_id}#comments-h` };
    case "mention":
      return { text: `${who} mentioned you in ${jamName}`, href: `/jams/${n.jam_id}` };
    case "pick":
      return { text: `${jamName} is an editors' pick`, href: `/jams/${n.jam_id}` };
    case "badge":
      return { text: `You earned a badge: ${badgeName(n.detail ?? "")}`, href: "/rewards" };
    case "circle_jam":
      return { text: `${who} started ${jamName} in your circle`, href: `/jams/${n.jam_id}` };
    case "tip":
      return { text: `${who} sent you a ${n.detail ?? ""} tip${n.jam ? ` for ${jamName}` : ""}`, href: "/purchases" };
    case "order":
      return { text: n.detail === "shipped" ? "Your order is on its way" : "Thanks! Your order is paid", href: "/purchases" };
    case "jam_finished":
      return { text: `${jamName} is finished and published`, href: `/jams/${n.jam_id}` };
  }
}

