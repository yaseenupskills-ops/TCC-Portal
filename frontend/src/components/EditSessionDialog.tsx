"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
} from "@/components/ui";
import {
  formatAttendanceError,
  fromSessionDatetimeLocal,
  toSessionDatetimeLocal,
} from "@/lib/attendance";
import { getSupabaseClient, type SessionItem } from "@/lib/supabase";

interface EditSessionDialogProps {
  session: SessionItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (updated: SessionItem) => void;
}

function EditSessionForm({
  session,
  onClose,
  onSaved,
}: {
  session: SessionItem;
  onClose: () => void;
  onSaved: (updated: SessionItem) => void;
}) {
  const [title, setTitle] = useState(session.title);
  const [startsAtLocal, setStartsAtLocal] = useState(() =>
    toSessionDatetimeLocal(session.starts_at),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Please enter a session title.");
      return;
    }

    const startsAtIso = fromSessionDatetimeLocal(startsAtLocal);
    if (!startsAtIso) {
      setError("Please choose a valid date and time.");
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error: updateError } = await supabase
        .from("sessions")
        .update({
          title: trimmedTitle,
          starts_at: startsAtIso,
        })
        .eq("id", session.id)
        .select("id, title, domain, starts_at, is_open, created_by")
        .single();

      if (updateError) {
        throw updateError;
      }

      onSaved(data as SessionItem);
      toast.success("Session updated.");
      onClose();
    } catch (err) {
      setError(formatAttendanceError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger-text"
        >
          {error}
        </div>
      )}

      <Input
        id="edit-session-title"
        label="Title"
        type="text"
        required
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="e.g. Week 4 Workshop"
        disabled={saving}
      />

      <Input
        id="edit-session-starts-at"
        label="Date and time"
        type="datetime-local"
        required
        value={startsAtLocal}
        onChange={(event) => setStartsAtLocal(event.target.value)}
        hint="Past dates are allowed to record earlier meetings."
        disabled={saving}
      />

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={saving}>
          {saving ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

export function EditSessionDialog({
  session,
  onOpenChange,
  onSaved,
}: EditSessionDialogProps) {
  return (
    <Dialog open={Boolean(session)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Edit session</DialogTitle>
        <DialogDescription>
          Update the session title or meeting date and time.
        </DialogDescription>
        {session && (
          <EditSessionForm
            key={session.id}
            session={session}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
