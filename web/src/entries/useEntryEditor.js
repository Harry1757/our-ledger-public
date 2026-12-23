import { useEffect, useRef, useState } from "react";
import { recommended, today, won } from "../data.js";
import { prepareEntry, freshDraft, editRestriction } from "./entry.js";
import { saveRecord, deleteRecord } from "./persistence.js";

export function useEntryEditor({
  session,
  scope,
  month,
  dayFilter,
  onSaved,
  onClose,
  notify,
}) {
  const { snapshot } = session;
  const [draft, setDraft] = useState(null),
    [editing, setEditing] = useState(null),
    [saving, setSaving] = useState(false),
    [saveError, setSaveError] = useState("");
  const amountRef = useRef(null),
    noteRef = useRef(null),
    createID = useRef(null),
    focusAfterSave = useRef(false);
  const pending = useRef(false);
  const restriction = editRestriction(editing, snapshot);
  useEffect(() => {
    setDraft((d) =>
      d && !editing && !saving && !d.note && !d.amount
        ? {
            ...d,
            scope,
            ...(scope === "personal" && snapshot
              ? { payer: snapshot.me, funding: "personal" }
              : {}),
            day: month === today().slice(0, 7) ? today() : month + "-01",
          }
        : d,
    );
  }, [scope, month]);
  useEffect(() => {
    if (snapshot && focusAfterSave.current) {
      focusAfterSave.current = false;
      requestAnimationFrame(() => amountRef.current?.focus());
    }
    if (snapshot && !draft)
      setDraft(
        freshDraft(
          scope,
          snapshot.me,
          month === today().slice(0, 7) ? today() : month + "-01",
        ),
      );
  }, [snapshot]);
  useEffect(() => {
    function shortcuts(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("record-search")?.focus();
      }
      if (
        e.key === "n" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        newEntry();
      }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [scope, snapshot, month, dayFilter, saving]);
  function newEntry() {
    if (!snapshot || saving) return;
    createID.current = null;
    setEditing(null);
    setSaveError("");
    setDraft(
      freshDraft(
        scope,
        snapshot.me,
        dayFilter || (month === today().slice(0, 7) ? today() : month + "-01"),
      ),
    );
    requestAnimationFrame(() => amountRef.current?.focus());
  }
  function editEntry(entry) {
    if (saving) return;
    setEditing(entry);
    setSaveError("");
    createID.current = null;
    setDraft({ ...entry, amount: won(entry.amount) });
    requestAnimationFrame(() => noteRef.current?.focus());
  }
  function changeDraft(change) {
    setSaveError("");
    setDraft((d) => ({ ...d, ...change }));
  }
  const automatic = draft && snapshot ? recommended(snapshot, draft.note) : "";
  async function saveEntry(e) {
    e.preventDefault();

    if (
      pending.current ||
      !session.isCurrent() ||
      !snapshot ||
      !draft ||
      restriction
    )
      return;
    const {
      entry: values,
      error,
      field,
    } = prepareEntry(draft, snapshot.me, editing, automatic);
    if (error) {
      setSaveError(error);
      if (field === "note") noteRef.current?.focus();
      return;
    }
    // Keep the same id if the server stored the entry but the response was lost.
    if (!editing) createID.current ??= crypto.randomUUID();
    const entry = editing ? values : { ...values, id: createID.current };
    setSaving(true);
    setSaveError("");

    pending.current = true;
    try {
      await saveRecord({ session, month, entry, editing, automatic });
      if (!session.isCurrent()) return;
      notify(
        editing
          ? "기록을 수정했어요."
          : `${entry.scope === "shared" ? "공용" : "개인"} ${entry.kind === "income" ? "수입" : "지출"}을 기록했어요.`,
      );

      onSaved(entry);
      setEditing(null);
      createID.current = null;
      setDraft(freshDraft(entry.scope, snapshot.me, entry.day));
      focusAfterSave.current = true;

      session.reload();
      requestAnimationFrame(() => amountRef.current?.focus());
    } catch (e) {
      if (!session.isCurrent()) return;
      if (e.status === 401 || e.status === 409) {
        session.expire();
        notify("연결이 바뀌어 이전 입력을 지웠어요.");
        return;
      }
      setSaveError(e.message);
    } finally {
      pending.current = false;
      if (session.isCurrent()) setSaving(false);
    }
  }
  async function deleteEntry() {
    if (
      pending.current ||
      !session.isCurrent() ||
      !editing ||
      !snapshot ||
      restriction
    )
      return;
    pending.current = true;
    setSaving(true);
    setSaveError("");
    try {
      await deleteRecord({ session, month, id: editing.id });
      if (!session.isCurrent()) return;
      onClose();
      setEditing(null);
      setDraft(
        freshDraft(
          scope,
          snapshot.me,
          dayFilter ||
            (month === today().slice(0, 7) ? today() : month + "-01"),
        ),
      );
      session.reload();
      notify("기록을 삭제했어요.");
    } catch (e) {
      if (!session.isCurrent()) return;
      if (e.status === 401 || e.status === 409) {
        session.expire();
        return;
      }
      setSaveError(e.message);
      onClose();
    } finally {
      pending.current = false;
      if (session.isCurrent()) setSaving(false);
    }
  }
  return {
    draft,
    editing,
    saving,
    saveError,
    amountRef,
    noteRef,
    automatic,
    restriction,
    newEntry,
    editEntry,
    changeDraft,
    saveEntry,
    deleteEntry,
  };
}
