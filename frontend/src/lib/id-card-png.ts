import QRCode from "qrcode";

interface MemberIdCardExportOptions {
  memberCode: string;
  fullName: string;
  roleLabel: string;
  teamLabel: string;
  tierLabel: string;
  stars: number;
  bandColorCss: string;
  bandInk: string;
}

function resolveCssColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  const varMatch = trimmed.match(/^var\((--[^,\s)]+)/);
  if (!varMatch) return trimmed || fallback;
  const resolved = getComputedStyle(document.documentElement)
    .getPropertyValue(varMatch[1])
    .trim();
  return resolved || fallback;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    return lines.slice(0, maxLines);
  }
  return lines;
}

/**
 * Generates and downloads a 2x-resolution PNG of the Member ID Card
 * including the club emblem, domain accent band, member details, and QR code.
 */
export async function downloadMemberIdCardPng(
  options: MemberIdCardExportOptions,
): Promise<void> {
  const width = 960;
  const height = 560;
  const bandHeight = 148;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize canvas context.");
  }

  const bandColor = resolveCssColor(options.bandColorCss, "#C93E1F");
  const [logoImg, qrDataUrl] = await Promise.all([
    loadImage("/brand/tcc-logo-light.webp"),
    QRCode.toDataURL(options.memberCode, {
      width: 280,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#121212", light: "#FFFFFF" },
    }),
  ]);
  const qrImg = await loadImage(qrDataUrl);

  // Outer rounded card clip
  drawRoundedRect(ctx, 8, 8, width - 16, height - 16, 36);
  ctx.save();
  ctx.clip();

  // Base surface
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  // Header band
  ctx.fillStyle = bandColor;
  ctx.fillRect(0, 0, width, bandHeight);

  // Circular club logo (100px on 2x canvas ≈ 50–56px at 1x)
  const logoDiameter = 96;
  const logoX = 48;
  const logoY = (bandHeight - logoDiameter) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(
    logoX + logoDiameter / 2,
    logoY + logoDiameter / 2,
    logoDiameter / 2,
    0,
    Math.PI * 2,
  );
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(logoImg, logoX, logoY, logoDiameter, logoDiameter);
  ctx.restore();

  // Club title inside header band (never overlapping logo)
  ctx.fillStyle = options.bandInk;
  ctx.textBaseline = "middle";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("TAMIL COMPUTING CLUB", 168, 56);
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("தமிழ் கணினி மன்றம்", 168, 94);

  ctx.textAlign = "right";
  ctx.font = "700 18px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("MEMBER PASS", width - 48, bandHeight / 2);
  ctx.textAlign = "left";

  // Member name
  ctx.fillStyle = "#1B1530";
  ctx.textBaseline = "top";
  ctx.font = "800 44px system-ui, -apple-system, sans-serif";
  const nameLines = wrapText(ctx, options.fullName, 530, 2);
  let y = 192;
  for (const line of nameLines) {
    ctx.fillText(line, 48, y);
    y += 52;
  }

  // Role & team line
  y += 14;
  ctx.fillStyle = "#4A4263";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${options.roleLabel}  ·  ${options.teamLabel}`, 48, y);

  // Tier & stars line
  y += 42;
  ctx.fillStyle = "#855900";
  ctx.font = "700 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${options.tierLabel} Tier  ·  ${options.stars} stars`, 48, y);

  // Member ID box
  const idBoxY = 418;
  drawRoundedRect(ctx, 48, idBoxY, 520, 90, 20);
  ctx.fillStyle = "#FBF7F0";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#EFE6D6";
  ctx.stroke();

  ctx.fillStyle = "#665C7D";
  ctx.font = "700 16px system-ui, -apple-system, sans-serif";
  ctx.fillText("MEMBER ID", 74, idBoxY + 18);

  ctx.fillStyle = "#1B1530";
  ctx.font = "800 32px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(options.memberCode, 74, idBoxY + 42);

  // QR code panel on the right
  const qrBoxSize = 280;
  const qrBoxX = width - 48 - qrBoxSize;
  const qrBoxY = 192;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#DDD0BA";
  ctx.stroke();
  ctx.drawImage(qrImg, qrBoxX + 16, qrBoxY + 16, qrBoxSize - 32, qrBoxSize - 32);

  ctx.textAlign = "center";
  ctx.fillStyle = "#665C7D";
  ctx.font = "600 16px system-ui, -apple-system, sans-serif";
  ctx.fillText("Scan for attendance", qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize + 18);
  ctx.textAlign = "left";

  ctx.restore();

  // Outer card border
  drawRoundedRect(ctx, 8, 8, width - 16, height - 16, 36);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#EFE6D6";
  ctx.stroke();

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${options.memberCode}-id-card.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
