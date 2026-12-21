"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Calendar, Plus, Search } from "lucide-react";
import { SkeletonRow } from "@/components/ui/Skeleton";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import Drawer from "@/components/ui/Drawer";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import Field, { Input, Textarea, Select } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { CommunityCasesTabs } from "@/components/community/SectionTabs";
import { useT } from "@/components/i18n/LanguageProvider";

type UserRef = { _id: string; name: string; email?: string; phone?: string; role?: string };
type Appointment = {
  _id: string;
  reason: string;
  proposedDate: string;
  endDate?: string;
  status: string;
  swNotes?: string;
  litigationNotes?: string;
};

/** Combine the next half-hour boundary as the default proposed time so the
 *  datetime-local input doesn't open at "now" (which we'd reject anyway). */
function defaultDateTime(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 0, 0, 0);
  if (d.getMinutes() === 0) d.setHours(d.getHours() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AppointmentsPage() {
  const t = useT();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Either the social worker already assigned to this community member, or
  // null if none — in which case we expose a search box so they can pick one.
  const [assignedSw, setAssignedSw] = useState<UserRef | null>(null);
  const [pickedSw, setPickedSw] = useState<UserRef | null>(null);

  // Inline social worker search — same UX as the staff booking form, only
  // smaller because community members rarely meet many staff.
  const [swQuery, setSwQuery] = useState("");
  const [swResults, setSwResults] = useState<UserRef[]>([]);

  // Form fields
  const [reason, setReason] = useState("");
  const [proposedDate, setProposedDate] = useState(defaultDateTime);
  const [duration, setDuration] = useState(30);

  useEffect(() => {
    Promise.all([
      fetch("/api/appointments").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/me").then((r) => r.json()).catch(() => ({})),
    ]).then(([apts, me]) => {
      setAppointments(apts.appointments ?? []);
      const sw = me?.user?.communityProfile?.assignedSocialWorker;
      if (sw && typeof sw === "object" && sw._id) {
        setAssignedSw(sw as UserRef);
        setPickedSw(sw as UserRef);
      }
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (assignedSw || swQuery.trim().length < 2) return;
    const handle = setTimeout(async () => {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(swQuery)}&role=socialworker`);
      const data = await res.json();
      if (res.ok) setSwResults(data.users ?? []);
    }, 250);
    return () => clearTimeout(handle);
  }, [swQuery, assignedSw]);

  function openForm() { setShowForm(true); setError(""); }
  function closeForm() { setShowForm(false); setError(""); }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!pickedSw) { setError(t("Pick a social worker first.")); return; }
    if (reason.trim().length < 5) { setError(t("Add a brief reason (5+ characters).")); return; }
    if (!proposedDate) { setError(t("Pick a date and time.")); return; }

    const start = new Date(proposedDate);
    if (isNaN(start.getTime()) || start.getTime() < Date.now()) {
      setError(t("Pick a future time."));
      return;
    }
    const end = new Date(start.getTime() + duration * 60_000);

    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim(),
          proposedDate: start.toISOString(),
          endDate: end.toISOString(),
          socialWorkerId: pickedSw._id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t("Failed to request appointment."));
        return;
      }
      setAppointments((prev) => [data.appointment, ...prev]);
      setSuccess(`${t("Request sent to")} ${pickedSw.name}. ${t("They'll be in touch.")}`);
      setShowForm(false);
      setReason("");
      setProposedDate(defaultDateTime());
      setDuration(30);
      setTimeout(() => setSuccess(""), 4000);
    } catch {
      setError(t("Network error."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <CommunityCasesTabs />

      <PageHeader
        icon={<Calendar size={24} />}
        title={t("Appointments")}
        subtitle={t("Request a meeting with your social worker. They'll confirm the time and route you to a lawyer if needed.")}>
        <Button leftIcon={<Plus size={16} aria-hidden />} onClick={openForm}>{t("Request")}</Button>
      </PageHeader>

      {success && <Alert tone="success">{success}</Alert>}

      <Drawer open={showForm} onClose={closeForm} title={t("New Appointment Request")} widthClass="max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}

          {/* Social worker — assigned by default, switchable when none */}
          <Field label={t("Social worker")} required>
            {assignedSw ? (
              <PersonTile person={assignedSw} />
            ) : pickedSw ? (
              <PersonTile person={pickedSw}
                action={<Button type="button" variant="ghost" size="sm" onClick={() => { setPickedSw(null); setSwQuery(""); setSwResults([]); }}>{t("Change")}</Button>} />
            ) : (
              <div className="space-y-2">
                <Input
                  leftIcon={<Search size={16} aria-hidden />}
                  placeholder={t("Type at least 2 letters of a social worker's name")}
                  value={swQuery}
                  onChange={(e) => { const v = e.target.value; setSwQuery(v); if (v.trim().length < 2) setSwResults([]); }}
                />
                {swResults.length > 0 && (
                  <ul className="rounded-[var(--radius-control)] border border-(--border) divide-y divide-(--border) overflow-hidden bg-(--surface)">
                    {swResults.map((u) => (
                      <li key={u._id}>
                        <button type="button"
                          onClick={() => { setPickedSw(u); setSwResults([]); setSwQuery(""); }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-(--bg-secondary) transition-colors">
                          <p className="text-sm font-medium text-(--text)">{u.name}</p>
                          {u.email && <p className="text-xs text-(--muted)">{u.email}</p>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-xs text-(--muted)">
                  {t("No social worker assigned yet — search for one and we'll route the request to them.")}
                </p>
              </div>
            )}
          </Field>

          <Field label={t("Reason")} required>
            <Textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={t("What do you need to discuss?")} />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Field label={t("Date & time")} required>
                <Input type="datetime-local" required value={proposedDate}
                  onChange={(e) => setProposedDate(e.target.value)}
                  min={new Date(Date.now() + 30 * 60_000).toISOString().slice(0, 16)} />
              </Field>
            </div>
            <Field label={t("Duration")}>
              <Select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                <option value={15}>{t("15 min")}</option>
                <option value={30}>{t("30 min")}</option>
                <option value={45}>{t("45 min")}</option>
                <option value={60}>{t("1 hour")}</option>
              </Select>
            </Field>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={closeForm}>{t("Cancel")}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{submitting ? t("Sending…") : t("Send Request")}</Button>
          </div>
        </form>
      </Drawer>

      {loading ? (
        <Card padding="none" className="divide-y divide-(--border)">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="px-5 py-4"><SkeletonRow trailing /></div>
          ))}
        </Card>
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={<Calendar size={20} />}
          title={t("No appointments yet.")}
          description={t("Request a meeting and your social worker will confirm a time.")}
          action={<Button variant="outline" leftIcon={<Plus size={16} aria-hidden />} onClick={openForm}>{t("Request an appointment")}</Button>}
        />
      ) : (
        <Card padding="none" className="divide-y divide-(--border)">
          {appointments.map((apt) => (
            <div key={apt._id} className="px-4 sm:px-5 py-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-(--text)">{apt.reason}</p>
                <p className="text-xs text-(--muted) mt-1 tabular-nums">
                  {t("Proposed:")} {new Date(apt.proposedDate).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </p>
                {apt.swNotes && (
                  <p className="text-xs text-(--muted) mt-1"><span className="font-semibold">{t("Social Worker note:")}</span> {apt.swNotes}</p>
                )}
                {apt.litigationNotes && (
                  <p className="text-xs text-(--muted) mt-1"><span className="font-semibold">{t("Lawyer note:")}</span> {apt.litigationNotes}</p>
                )}
              </div>
              <StatusBadge domain="appointment" value={apt.status} className="shrink-0" />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function PersonTile({ person, action }: { person: UserRef; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-(--border) bg-(--bg) px-3.5 py-2.5 text-sm flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium text-(--text) truncate">{person.name}</p>
        {person.email && <p className="text-xs text-(--muted) mt-0.5 truncate">{person.email}</p>}
      </div>
      {action}
    </div>
  );
}
