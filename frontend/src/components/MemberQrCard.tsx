"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
        // Intentionally high-contrast black-on-white for reliable camera scanning in both themes.
        dark: "#121212",
        light: "#ffffff",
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
    <Card aria-labelledby="qr-heading">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle id="qr-heading">Attendance QR</CardTitle>
          <CardDescription>
            Present this code to a lead during club meetings.
          </CardDescription>
        </div>
        <span
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal/40 bg-teal/15 text-teal-text"
          aria-hidden="true"
        >
          <QrCode className="h-4 w-4" />
        </span>
      </CardHeader>

      <CardContent className="flex flex-col items-center">
        <div className="flex aspect-square w-full max-w-[232px] items-center justify-center rounded-[20px] border-2 border-border-stone-strong bg-[#ffffff] p-3">
          {error ? (
            <p className="px-4 text-center text-xs text-danger">{error}</p>
          ) : qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`QR code encoding member ID ${memberCode}`}
              className="h-full w-full rounded-lg object-contain"
            />
          ) : (
            <div
              className="h-full w-full animate-pulse rounded-lg bg-surface-2"
              aria-label="Generating QR code"
            />
          )}
        </div>

        <p className="mt-3 font-mono text-sm tracking-wider text-gold tabular-nums">
          {memberCode}
        </p>

        <Button
          type="button"
          variant="secondary"
          onClick={handleDownload}
          disabled={!qrDataUrl}
          className="mt-4 w-full"
        >
          <Download className="h-4 w-4 text-gold" aria-hidden="true" />
          Download PNG
        </Button>
      </CardContent>
    </Card>
  );
}
