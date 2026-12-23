import { saveDemoEntry, removeDemoEntry, verifySaved } from "../data.js";
import { api } from "../api.js";
export async function saveRecord({
  session,
  month,
  entry,
  editing,
  automatic,
}) {
  const { snapshot, demo, months } = session;
  if (demo) {
    const saved = {
      ...editing,
      ...entry,
      id: editing?.id || entry.id,
      owner: editing?.owner || snapshot.me,
      category: entry.category || automatic || snapshot.categories.at(-1).id,
    };
    saveDemoEntry(months, month, saved);
  } else {
    const saved = await api("ledger", {
      method: "POST",
      body: JSON.stringify({
        action: editing ? "update" : "create",
        webSession: snapshot.webSession,
        ...(editing ? { id: editing.id } : {}),
        entry,
      }),
    });
    verifySaved(saved, entry);
  }
}
export async function deleteRecord({ session, month, id }) {
  if (session.demo) {
    removeDemoEntry(session.months, month, id);
    return;
  }
  await api("ledger", {
    method: "POST",
    body: JSON.stringify({
      action: "delete",
      id,
      webSession: session.snapshot.webSession,
    }),
  });
}
