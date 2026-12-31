"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { StarIcon } from "@/components/StarIcon";
import { CountUp } from "@/components/ui/count-up";
import { DOMAIN_OPTIONS, getDomainSlug, type DomainValue } from "@/lib/domains";
import {
  getSupabaseClient,
  type UploadItem,
  type UploadKind,
} from "@/lib/supabase";
import { useAuthSession } from "@/lib/use-auth-session";
import {
  UPLOADS_BUCKET,
  buildUploadFilePath,
  computeFileSha256,
  formatFileSize,
  formatUploadError,
  validateLinkUrl,
  validateUploadFile,
} from "@/lib/uploads";

type SourceMode = "file" | "link";

interface UploadSuccess {
  title: string;
  starsAwarded: number;
}

export default function UploadPage() {
  const viewer = useAuthSession();
  const { configured, userId, loading: authLoading, error: authError } = viewer;

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [kind, setKind] = useState<UploadKind>("certificate");
  const [sourceMode, setSourceMode] = useState<SourceMode>("file");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [domain, setDomain] = useState<DomainValue>(DOMAIN_OPTIONS[0].value);
  const [file, setFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<UploadSuccess | null>(null);

  // Pre-fill domain from the member's profile if it matches a known option.
  useEffect(() => {
    if (!configured || !userId) return;
    let active = true;
    const supabase = getSupabaseClient();

    supabase
      .from("profiles")
      .select("domain")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data?.domain) return;
        const match = DOMAIN_OPTIONS.find(
          (opt) => opt.value.toLowerCase() === String(data.domain).trim().toLowerCase(),
        );
        if (match) {
          setDomain(match.value);
        }
      });

    return () => {
      active = false;
    };
  }, [configured, userId]);

  function handleKindChange(nextKind: UploadKind) {
    setKind(nextKind);
    setError(null);
    if (nextKind === "certificate") {
      setSourceMode("file");
    }
  }

  function handleFileChange(selected: File | null) {
    setError(null);
    setSuccess(null);

    if (!selected) {
      setFile(null);
      return;
    }

    const validationError = validateUploadFile(selected);
    if (validationError) {
      setError(validationError);
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setFile(selected);
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setFile(null);
    setLinkUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!configured || !userId) {
      setError("You must be signed in to upload.");
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const trimmedLink = linkUrl.trim();

    if (!trimmedTitle) {
      setError("Please enter a title.");
      return;
    }

    const usingLink = kind === "work" && sourceMode === "link";

    if (usingLink) {
      const urlError = validateLinkUrl(trimmedLink);
      if (urlError) {
        setError(urlError);
        return;
      }
    } else {
      if (!file) {
        setError("Please choose a PDF, JPG, or PNG file to upload.");
        return;
      }
      const fileError = validateUploadFile(file);
      if (fileError) {
        setError(fileError);
        return;
      }
    }

    setSubmitting(true);
    const supabase = getSupabaseClient();
    let uploadedFilePath: string | null = null;

    try {
      let inserted: UploadItem | null = null;

      if (usingLink) {
        setStatusText("Saving link...");
        const { data, error: insertError } = await supabase
          .from("uploads")
          .insert({
            member_id: userId,
            kind,
            title: trimmedTitle,
            description: trimmedDescription || null,
            domain,
            link_url: trimmedLink,
          })
          .select(
            "id, kind, title, description, domain, file_path, link_url, stars_awarded, created_at",
          )
          .single();

        if (insertError) {
          throw insertError;
        }
        inserted = data as UploadItem;
      } else if (file) {
        setStatusText("Checking file fingerprint...");
        const fileHash = await computeFileSha256(file);

        const filePath = buildUploadFilePath(userId, file.name);
        setStatusText("Uploading file...");
        const { error: uploadError } = await supabase.storage
          .from(UPLOADS_BUCKET)
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          throw uploadError;
        }

        uploadedFilePath = filePath;

        setStatusText("Saving upload...");
        const { data, error: insertError } = await supabase
          .from("uploads")
          .insert({
            member_id: userId,
            kind,
            title: trimmedTitle,
            description: trimmedDescription || null,
            domain,
            file_path: filePath,
            file_hash: fileHash,
          })
          .select(
            "id, kind, title, description, domain, file_path, link_url, stars_awarded, created_at",
          )
          .single();

        if (insertError) {
          // Clean up the orphaned file if the database insert fails.
          await supabase.storage
            .from(UPLOADS_BUCKET)
            .remove([uploadedFilePath])
            .catch(() => {});
          uploadedFilePath = null;
          throw insertError;
        }

        inserted = data as UploadItem;
        uploadedFilePath = null;
      }

      if (inserted) {
        setSuccess({
          title: inserted.title,
          starsAwarded: inserted.stars_awarded,
        });
        resetForm();

        if (
          inserted.stars_awarded > 0 &&
          typeof window !== "undefined" &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          import("canvas-confetti")
            .then(({ default: confetti }) => {
              confetti({
                particleCount: 70,
                spread: 65,
                origin: { y: 0.65 },
                colors: [
                  "#FF5A36",
                  "#FFC53D",
                  "#7C5CFF",
                  "#2DD4A7",
                  "#3B82F6",
                  "#FF5C8A",
                ],
              });
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      setError(formatUploadError(err));
    } finally {
      setSubmitting(false);
      setStatusText(null);
    }
  }

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      {configured && authLoading && (
        <div
          className="h-96 animate-pulse rounded-2xl border border-stone-border bg-stone-surface"
          aria-label="Loading upload form"
        />
      )}

      {configured && !authLoading && authError && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not load session</p>
          <p className="mt-1 text-stone-text/90">{authError}</p>
        </div>
      )}

      {configured && !authLoading && userId && (
        <section
          aria-labelledby="upload-heading"
          className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25 sm:p-6"
        >
          <div className="mb-6">
            <h1
              id="upload-heading"
              className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl"
            >
              Upload certificate or work
            </h1>
            <p className="mt-1 text-sm text-stone-muted">
              Add a certificate or project to earn stars instantly. Up to 3
              starred uploads per day (10 stars each).
            </p>
          </div>

          {success && (
            <div
              role="status"
              className={`mb-5 rounded-xl border p-4 text-sm ${
                success.starsAwarded > 0
                  ? "border-gold/50 bg-gold/10 text-stone-text"
                  : "border-teal/60 bg-teal/15 text-stone-text"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <StarIcon
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    success.starsAwarded > 0 ? "text-gold" : "text-stone-muted"
                  }`}
                />
                <div className="space-y-2">
                  <p className="font-heading text-base font-bold text-text-primary">
                    {success.starsAwarded > 0 ? (
                      <>
                        You earned{" "}
                        <CountUp
                          value={success.starsAwarded}
                          durationMs={600}
                          className="text-gold-text tabular-nums"
                        />{" "}
                        stars
                      </>
                    ) : (
                      "Daily star limit reached, upload saved with 0 stars"
                    )}
                  </p>
                  <p className="text-xs text-stone-muted">
                    Saved <span className="text-stone-text">{success.title}</span>.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href="/uploads"
                      className="inline-flex min-h-9 items-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-text transition hover:border-gold/60"
                    >
                      View my uploads
                    </Link>
                    <Link
                      href="/profile"
                      className="inline-flex min-h-9 items-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-gold transition hover:border-gold/60"
                    >
                      Back to profile
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-vermilion/60 bg-vermilion/15 px-4 py-3 text-sm text-stone-text"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-stone-text">
                Type
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { value: "certificate", label: "Certificate" },
                    { value: "work", label: "Work / Project" },
                  ] as const
                ).map((option) => {
                  const selected = kind === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleKindChange(option.value)}
                      disabled={submitting}
                      aria-pressed={selected}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-60 ${
                        selected
                          ? "border-gold/70 bg-vermilion/25 text-gold"
                          : "border-stone-border bg-stone-bg text-stone-muted hover:border-stone-muted/60 hover:text-stone-text"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-1.5">
              <label
                htmlFor="upload-title"
                className="block text-sm font-medium text-stone-text"
              >
                Title
              </label>
              <input
                id="upload-title"
                name="title"
                type="text"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={
                  kind === "certificate"
                    ? "e.g. AWS Cloud Practitioner"
                    : "e.g. Tamil Typing Practice App"
                }
                disabled={submitting}
                className="w-full min-h-11 rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="upload-description"
                className="block text-sm font-medium text-stone-text"
              >
                Description{" "}
                <span className="font-normal text-stone-muted">(optional)</span>
              </label>
              <textarea
                id="upload-description"
                name="description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Brief details about what you learned or built"
                disabled={submitting}
                className="w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 py-2.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="upload-domain"
                className="block text-sm font-medium text-stone-text"
              >
                Domain
              </label>
              <select
                id="upload-domain"
                name="domain"
                value={domain}
                onChange={(event) =>
                  setDomain(event.target.value as DomainValue)
                }
                disabled={submitting}
                className="w-full min-h-11 rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {DOMAIN_OPTIONS.map((option) => (
                  <option
                    key={getDomainSlug(option.value)}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {kind === "work" && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-text">
                  Submission source
                </legend>
                <div className="inline-flex rounded-xl border border-stone-border bg-stone-bg p-1">
                  {(
                    [
                      { value: "file", label: "Upload file" },
                      { value: "link", label: "Link URL" },
                    ] as const
                  ).map((mode) => {
                    const active = sourceMode === mode.value;
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        onClick={() => {
                          setSourceMode(mode.value);
                          setError(null);
                        }}
                        disabled={submitting}
                        aria-pressed={active}
                        className={`min-h-9 rounded-lg px-4 text-xs font-medium transition ${
                          active
                            ? "bg-teal/30 text-stone-text ring-1 ring-teal/60"
                            : "text-stone-muted hover:text-stone-text"
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {kind === "work" && sourceMode === "link" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="upload-link"
                  className="block text-sm font-medium text-stone-text"
                >
                  Link URL
                </label>
                <input
                  id="upload-link"
                  name="link_url"
                  type="url"
                  required
                  value={linkUrl}
                  onChange={(event) => setLinkUrl(event.target.value)}
                  placeholder="https://github.com/your-username/project"
                  disabled={submitting}
                  className="w-full min-h-11 rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
                />
                <p className="text-xs text-stone-muted">
                  Link to a GitHub repo, live demo, or article.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor="upload-file"
                  className="block text-sm font-medium text-stone-text"
                >
                  File
                </label>
                <div className="rounded-xl border border-dashed border-stone-border bg-stone-bg p-4">
                  <input
                    ref={fileInputRef}
                    id="upload-file"
                    name="file"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
                    onChange={(event) =>
                      handleFileChange(event.target.files?.[0] ?? null)
                    }
                    disabled={submitting}
                    className="block w-full text-sm text-stone-muted file:mr-3 file:min-h-9 file:cursor-pointer file:rounded-lg file:border file:border-stone-border file:bg-stone-surface-elevated file:px-3.5 file:text-xs file:font-medium file:text-stone-text file:transition hover:file:border-gold/50 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  {file ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-teal/40 bg-teal/10 px-3 py-2 text-xs">
                      <span className="truncate font-medium text-stone-text">
                        {file.name}
                      </span>
                      <span className="shrink-0 text-stone-muted">
                        {formatFileSize(file.size)}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-2.5 text-xs text-stone-muted">
                      PDF, JPG, or PNG. Maximum size 5 MB.
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-11 w-full items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (statusText ?? "Uploading...") : "Submit upload"}
            </button>
          </form>
        </section>
      )}
    </AppShell>
  );
}
