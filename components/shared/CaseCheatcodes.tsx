"use client";

/**
 * "Cheatcode" comments — pinned strategy notes the team writes on a case.
 * Original commenter can edit / delete / pin; everyone else can only reply.
 * Pinned comments float at the top of the panel (and on the workflow graph
 * later) so the cheatcode lines stay visible.
 */

import { useEffect, useRef, useState } from "react";
import { Pin } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import Button from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { useConfirm } from "@/components/ui/Dialog";

type Reply = {
  _id: string;
  text: string;
  by: string;
  byName: string;
  byRole?: string;
  createdAt: string;
  editedAt?: string;
};
type Comment = {
  _id: string;
  text: string;
  by: string;
  byName: string;
  byRole?: string;
  pinned?: boolean;
  createdAt: string;
  editedAt?: string;
  replies: Reply[];
};

interface Props {
  caseId: string;
  comments: Comment[];
  /** Current session user id — used to gate edit / delete / pin to the
   *  comment author. Optional: when omitted the component fetches it
   *  from `/api/users/me` on mount, so server-rendered pages don't have
   *  to thread the session through. */
  currentUserId?: string;
  onChanged: () => void;
}

function fmtRel(iso: string) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1)  return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const ErrorLine = ({ children }: { children: string }) =>
  <p className="text-xs px-2.5 py-1.5 rounded-lg" style={{ background: "var(--error-bg)", color: "var(--error-text)" }} role="alert">{children}</p>;

export default function CaseCheatcodes({ caseId, comments, currentUserId: cuidProp, onChanged }: Props) {
  const t = useT();
  const [draft, setDraft]     = useState("");
  const [pinDraft, setPinDraft] = useState(true);
  const [adding, setAdding]   = useState(false);
  const [busy, setBusy]       = useState(false);
  const [err, setErr]         = useState("");
  // Resolve current user id once. The author-edit gate is purely cosmetic
  // (the server enforces it again) so a brief delay before the buttons
  // appear is acceptable.
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(cuidProp);
  useEffect(() => {
    if (currentUserId) return;
    fetch("/api/users/me").then(r => r.json()).then((d: { user?: { _id: string } }) => {
      if (d.user?._id) setCurrentUserId(d.user._id);
    }).catch(() => {});
  }, [currentUserId]);

  // Pinned first, then most-recent first within each bucket.
  const sorted = [...comments].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  async function call(body: unknown) {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/cases/${caseId}/comments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        setErr((d as { error?: string }).error ?? t("Failed."));
        return false;
      }
      onChanged();
      return true;
    } catch {
      setErr(t("Network error."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!draft.trim()) return;
    const ok = await call({ op: "add", text: draft.trim(), pinned: pinDraft });
    if (ok) { setDraft(""); setAdding(false); }
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) overflow-hidden" style={{ boxShadow: "var(--shadow-sm)" }}>
      <header className="px-4 py-3 border-b border-(--border) flex items-center justify-between gap-2"
        style={{ background: "color-mix(in srgb, var(--warning) 8%, var(--surface))" }}>
        <h2 className="text-sm font-bold inline-flex items-center gap-2" style={{ color: "var(--warning-text)" }}>
          <Pin size={15} aria-hidden /> {t("Cheatcodes & Notes")}
          <span className="text-(--muted) font-normal text-xs">· {comments.length}</span>
        </h2>
        {!adding && (
          <Button variant="link" size="sm" onClick={() => setAdding(true)}>{t("+ Add note")}</Button>
        )}
      </header>

      <div className="px-4 py-3 space-y-3">
        {err && <ErrorLine>{err}</ErrorLine>}

        {adding && (
          <div className="rounded-[var(--radius-control)] border border-(--border) bg-(--bg) p-3 space-y-2">
            <Textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} controlSize="sm" autoFocus
              placeholder={t("e.g. Police negligence visible from para 7 of FIR — useful at admission stage")} />
            <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={pinDraft} onChange={e => setPinDraft(e.target.checked)} className="accent-(--accent)" />
                <span className="text-(--muted)">{t("Pin to top")}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => { setAdding(false); setDraft(""); setErr(""); }}>{t("Cancel")}</Button>
                <Button size="sm" onClick={add} loading={busy} disabled={!draft.trim()}>{t("Save")}</Button>
              </div>
            </div>
          </div>
        )}

        {sorted.length === 0 && !adding && (
          <p className="text-xs text-(--muted) italic px-1 py-2">{t("No notes yet. Pin the one or two facts that make this case winnable.")}</p>
        )}

        {sorted.map(c => (
          <CommentRow key={c._id} caseId={caseId} comment={c}
            currentUserId={currentUserId} onChanged={onChanged} />
        ))}
      </div>
    </section>
  );
}

function CommentRow({ caseId, comment, currentUserId, onChanged }: {
  caseId: string;
  comment: Comment;
  currentUserId?: string;
  onChanged: () => void;
}) {
  const t = useT();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState(comment.text);
  const [replying, setReplying] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [busy, setBusy]       = useState(false);
  const [err, setErr]         = useState("");
  const isMine = comment.by === currentUserId;
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset the local edit state when the parent re-renders with a freshly
  // saved version of the comment (avoids stale draft after save).
  useEffect(() => { setDraft(comment.text); setEditing(false); }, [comment.text]);

  async function call(body: unknown) {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/cases/${caseId}/comments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        setErr((d as { error?: string }).error ?? t("Failed."));
        return false;
      }
      onChanged();
      return true;
    } catch {
      setErr(t("Network error."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const ok = await confirm({ title: t("Delete this note?"), description: t("This can't be undone."), confirmLabel: t("Delete"), danger: true });
    if (ok) call({ op: "delete", commentId: comment._id });
  }

  return (
    <div ref={containerRef} className="rounded-[var(--radius-control)] border p-3"
      style={{
        background: comment.pinned
          ? "color-mix(in srgb, var(--warning) 6%, var(--surface))"
          : "var(--surface)",
        borderColor: comment.pinned
          ? "color-mix(in srgb, var(--warning) 35%, transparent)"
          : "var(--border)",
      }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-(--muted) flex items-center gap-1.5 flex-wrap">
            {comment.pinned && <Pin size={12} aria-label={t("Pinned")} style={{ color: "var(--warning-text)" }} />}
            <span className="font-semibold text-(--text)">{comment.byName}</span>
            {comment.byRole && <span>· {comment.byRole}</span>}
            <span>· {fmtRel(comment.createdAt)}</span>
            {comment.editedAt && <span className="italic">{t("(edited)")}</span>}
          </p>
          {editing ? (
            <div className="mt-2 space-y-2">
              <Textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} controlSize="sm" />
              <div className="flex items-center gap-1.5">
                <Button size="sm" loading={busy} disabled={!draft.trim()}
                  onClick={async () => {
                    const ok = await call({ op: "edit", commentId: comment._id, text: draft.trim() });
                    if (ok) setEditing(false);
                  }}>{t("Save")}</Button>
                <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(comment.text); }}>{t("Cancel")}</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-(--text) mt-1 whitespace-pre-line leading-relaxed">{comment.text}</p>
          )}
        </div>

        {isMine && !editing && (
          <div className="flex items-center gap-1 text-[12px] shrink-0">
            <Button variant="ghost" size="sm" className="!h-7 !px-2 text-(--muted)" onClick={() => call({ op: "togglePin", commentId: comment._id })}>
              {comment.pinned ? t("Unpin") : t("Pin")}
            </Button>
            <Button variant="ghost" size="sm" className="!h-7 !px-2" onClick={() => setEditing(true)}>{t("Edit")}</Button>
            <Button variant="ghost" size="sm" className="!h-7 !px-2 text-(--error)" onClick={remove}>{t("Delete")}</Button>
          </div>
        )}
      </div>

      {err && <div className="mt-2"><ErrorLine>{err}</ErrorLine></div>}

      {comment.replies.length > 0 && (
        <div className="mt-3 pl-3 space-y-2 border-l border-(--border)">
          {comment.replies.map(r => (
            <ReplyRow key={r._id} caseId={caseId} commentId={comment._id} reply={r}
              currentUserId={currentUserId} onChanged={onChanged} />
          ))}
        </div>
      )}

      <div className="mt-2">
        {replying ? (
          <div className="flex items-end gap-2">
            <Textarea value={replyDraft} onChange={e => setReplyDraft(e.target.value)} rows={2} controlSize="sm"
              placeholder={t("Reply…")} className="flex-1 !min-h-0 text-xs" />
            <Button size="sm" loading={busy} disabled={!replyDraft.trim()}
              onClick={async () => {
                const ok = await call({ op: "reply", commentId: comment._id, text: replyDraft.trim() });
                if (ok) { setReplyDraft(""); setReplying(false); }
              }}>{t("Reply")}</Button>
            <Button size="sm" variant="ghost" onClick={() => { setReplying(false); setReplyDraft(""); }}>{t("Cancel")}</Button>
          </div>
        ) : (
          <Button variant="link" size="sm" onClick={() => setReplying(true)} className="text-[12px]">{t("+ Reply")}</Button>
        )}
      </div>
    </div>
  );
}

function ReplyRow({ caseId, commentId, reply, currentUserId, onChanged }: {
  caseId: string;
  commentId: string;
  reply: Reply;
  currentUserId?: string;
  onChanged: () => void;
}) {
  const t = useT();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState(reply.text);
  const [busy, setBusy]       = useState(false);
  const isMine = reply.by === currentUserId;

  useEffect(() => { setDraft(reply.text); setEditing(false); }, [reply.text]);

  async function call(body: unknown) {
    setBusy(true);
    try {
      const r = await fetch(`/api/cases/${caseId}/comments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const ok = await confirm({ title: t("Delete this reply?"), confirmLabel: t("Delete"), danger: true });
    if (ok) call({ op: "deleteReply", commentId, replyId: reply._id });
  }

  return (
    <div className="text-xs">
      <p className="text-(--muted)">
        <span className="font-semibold text-(--text)">{reply.byName}</span>
        {reply.byRole && <span className="ml-1.5">· {reply.byRole}</span>}
        <span className="ml-1.5">· {fmtRel(reply.createdAt)}</span>
        {reply.editedAt && <span className="ml-1.5 italic">{t("(edited)")}</span>}
      </p>
      {editing ? (
        <div className="mt-1 space-y-1.5">
          <Textarea value={draft} onChange={e => setDraft(e.target.value)} rows={2} controlSize="sm" className="!min-h-0 text-xs" />
          <div className="flex items-center gap-1.5">
            <Button size="sm" className="!h-7" loading={busy} disabled={!draft.trim()}
              onClick={async () => {
                await call({ op: "editReply", commentId, replyId: reply._id, text: draft.trim() });
                setEditing(false);
              }}>{t("Save")}</Button>
            <Button size="sm" variant="ghost" className="!h-7" onClick={() => { setEditing(false); setDraft(reply.text); }}>{t("Cancel")}</Button>
          </div>
        </div>
      ) : (
        <p className="text-(--text) whitespace-pre-line leading-relaxed mt-0.5">{reply.text}</p>
      )}
      {isMine && !editing && (
        <div className="flex items-center gap-1 mt-1 text-[12px]">
          <Button variant="link" size="sm" className="text-[12px]" onClick={() => setEditing(true)}>{t("Edit")}</Button>
          <Button variant="link" size="sm" className="text-[12px] !text-(--error)" onClick={remove}>{t("Delete")}</Button>
        </div>
      )}
    </div>
  );
}
