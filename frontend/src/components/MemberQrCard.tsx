"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface MemberQrCardProps {
  memberCode: string;
}

export function MemberQrCard({ memberCode }: MemberQrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    QRCode.toDataURL(memberCode, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#1c1712",
        light: "#faf6ef",
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not generate QR code. Please refresh the page.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [memberCode]);

  function handleDownload() {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${memberCode}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <section
      aria-labelledby="qr-heading"
      className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="qr-heading" className="text-base font-semibold text-stone-text">
            Attendance QR Code
          </h2>
          <p className="mt-0.5 text-xs text-stone-muted">
            Show this to a lead to mark your attendance
          </p>
        </div>
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-teal/50 bg-teal/15 text-teal">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <path d="M14 14h3v3h-3z" />
            <path d="M20 14v.01" />
            <path d="M14 20h.01" />
            <path d="M17 20h4v-3" />
          </svg>
        </span>
      </div>

      <div className="mt-5 flex flex-col items-center">
        <div className="flex aspect-square w-full max-w-[240px] items-center justify-center rounded-2xl border-2 border-gold/30 bg-[#faf6ef] p-3 shadow-inner">
          {error ? (
            <p className="px-4 text-center text-xs text-[#a8391f]">{error}</p>
          ) : qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`QR code encoding member ID ${memberCode}`}
              className="h-full w-full rounded-lg object-contain"
            />
          ) : (
            <div
              className="h-full w-full animate-pulse rounded-lg bg-[#1c1712]/10"
              aria-label="Generating QR code"
            />
          )}
        </div>

        <p className="mt-3 font-mono text-sm tracking-wider text-gold">
          {memberCode}
        </p>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!qrDataUrl}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-teal/60 bg-teal/20 px-4 text-sm font-medium text-stone-text transition hover:bg-teal/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 text-gold"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Download PNG
        </button>
      </div>
    </section>
  );
}
