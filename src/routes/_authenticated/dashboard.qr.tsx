import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, Download, Eye, MessageCircle, Printer, Share2 } from "lucide-react";
import { track } from "@/lib/posthog";
import { accountQuery } from "@/lib/account";
import { sanitizeSourceParam } from "@/lib/source";
import { shopTypeOf, typeWords } from "@/lib/shop-type";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/qr")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery),
  pendingComponent: DashboardLoading,
  component: QrPage,
});

const CAMPAIGNS = [
  { label: "Instagram bio", value: "instagram-bio" },
  { label: "WhatsApp status", value: "whatsapp-status" },
  { label: "Facebook", value: "facebook" },
  { label: "Printed QR code", value: "qr" },
  { label: "Custom label", value: "custom" },
] as const;

/** Escape user-controlled text before it is interpolated into the
 *  print window's raw HTML (the business name is free text). */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * QR Code & sharing (Step 04). The code encodes the canonical shop
 * URL with ?src=qr so scans are labelled as QR visits in Analytics.
 * Error-correction level M and a plain ink-on-white code (brand ink
 * #1E2330, no logo inside) so it stays easy to scan. Rendered
 * locally in the browser with the `qrcode` package; nothing is
 * uploaded anywhere. Copy follows the page type — shops say
 * "shop", menu cards say "menu".
 */
const QR_INK = "#1E2330";

export function QrPage() {
  const { data: acc } = useSuspenseQuery(accountQuery);
  const p = acc.profile;
  const words = typeWords(shopTypeOf(p));
  const businessName = p.display_name || p.username || `Your ${words.place}`;
  const shopUrl = `https://izzytag.shop/${p.username}`;
  const qrUrl = `${shopUrl}?src=qr`;
  const scanLine = words.place === "menu" ? "Scan to see our menu." : "Scan to explore our shop.";

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [svgMarkup, setSvgMarkup] = useState("");
  const [campaign, setCampaign] = useState<string>("instagram-bio");
  const [customLabel, setCustomLabel] = useState("");

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, qrUrl, {
        errorCorrectionLevel: "M",
        width: 560,
        margin: 2,
        color: { dark: QR_INK, light: "#ffffff" },
      })
        .then(() => {
          // qrcode pins inline style width/height to the bitmap size
          // (560px), which overrides the responsive CSS classes and
          // overflows phone screens. Clear it so CSS sizes the canvas;
          // the 560px bitmap (PNG download / print) is unaffected.
          const c = canvasRef.current;
          if (c) {
            c.style.width = "";
            c.style.height = "";
          }
        })
        .catch(() => {});
    }
    QRCode.toString(qrUrl, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      color: { dark: QR_INK, light: "#ffffff" },
    })
      .then(setSvgMarkup)
      .catch(() => {});
  }, [qrUrl]);

  const campaignSlug = campaign === "custom" ? (sanitizeSourceParam(customLabel) ?? "link") : campaign;
  const campaignUrl = `${shopUrl}?src=${campaignSlug}`;

  async function copyText(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(message);
    } catch {
      toast.error("Couldn't copy — long-press the link to copy it");
    }
  }

  function downloadPng() {
    track("qr_share", { method: "download_png" });
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${p.username}-izzy-qr.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  }

  function downloadSvg() {
    if (!svgMarkup) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svgMarkup], { type: "image/svg+xml" }));
    a.download = `${p.username}-izzy-qr.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function printQr() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const win = window.open("", "_blank", "width=640,height=760");
    if (!win) {
      toast.error("Allow pop-ups to print your QR code");
      return;
    }
    const img = canvas.toDataURL("image/png");
    const safeName = escapeHtml(businessName);
    win.document.write(`<!doctype html>
<html><head><title>${safeName} — ${words.place} QR code</title>
<style>
  body { font-family: system-ui, sans-serif; text-align: center; padding: 48px 24px; color: #1E2330; }
  .band { background: #D2E823; border-radius: 999px; padding: 10px 20px; font-weight: 700; font-size: 18px; display: inline-block; margin-bottom: 28px; }
  img { width: 320px; height: 320px; }
  h1 { font-size: 28px; margin: 24px 0 8px; }
  p { font-size: 18px; margin: 4px 0; color: #1E2330; }
  .url { font-size: 15px; color: #5b6172; margin-top: 16px; }
</style></head>
<body>
  <div class="band">${scanLine}</div>
  <div><img src="${img}" alt="QR code for ${shopUrl}" /></div>
  <h1>${safeName}</h1>
  <p>${scanLine}</p>
  <p class="url">${shopUrl.replace("https://", "")}</p>
  <script>window.onload = () => window.print();</script>
</body></html>`);
    win.document.close();
  }

  async function shareNative() {
    track("qr_share", { method: "share" });
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: businessName,
          text:
            words.place === "menu"
              ? `${businessName} on izzy — see our menu.`
              : `${businessName} on izzy — browse the catalogue and order on WhatsApp.`,
          url: shopUrl,
        });
        return;
      } catch {
        return; // user closed the share sheet — not an error
      }
    }
    await copyText(shopUrl, "Shop link copied");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">QR Code</h1>
        <p className="mt-1 text-base text-muted-foreground">
          {words.place === "menu"
            ? "Put your menu on every table — table stands, counters, packaging, flyers."
            : "Take your shop offline — counters, packaging, flyers, market stalls."}
        </p>
      </div>

      <section className="overflow-hidden rounded-3xl border bg-card text-center">
        <div className="bg-[#D2E823] px-5 py-5 text-[#1E2330] sm:px-8">
          <h2 className="text-xl font-bold">
            {words.place === "menu" ? "Your menu, one scan away." : "Take your shop offline."}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-base text-[#1E2330]/80">
            {words.place === "menu"
              ? "Customers scan the code and see your full menu instantly — no app, no typing."
              : "Let customers scan your QR code and explore your products instantly."}
          </p>
        </div>
        <div className="p-5 sm:p-8">
          <div className="mx-auto w-fit max-w-full rounded-3xl border-2 border-[#1E2330] bg-white p-4">
            <canvas ref={canvasRef} className="block aspect-square h-auto w-60 max-w-full" role="img" aria-label={`QR code linking to ${shopUrl}`} />
          </div>
          <p className="mt-4 break-words text-lg font-bold">{businessName}</p>
          <p className="text-base text-muted-foreground">{scanLine}</p>
          <p className="mt-1 break-all text-sm font-medium text-primary">{shopUrl.replace("https://", "")}</p>

          <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-2">
            <Button onClick={downloadPng} className="min-h-[48px] min-w-0 px-2 text-sm sm:px-5 sm:text-base"><Download className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">Download PNG</span></Button>
            <Button variant="outline" onClick={printQr} className="min-h-[48px] min-w-0 px-2 text-sm sm:px-5 sm:text-base"><Printer className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">Print</span></Button>
            <Button variant="outline" onClick={() => copyText(shopUrl, `${words.myPlace} link copied`)} className="min-h-[48px] min-w-0 px-2 text-sm sm:px-5 sm:text-base"><Copy className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">Copy link</span></Button>
            <Button variant="outline" onClick={shareNative} className="min-h-[48px] min-w-0 px-2 text-sm sm:px-5 sm:text-base"><Share2 className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">Share</span></Button>
            <Button variant="outline" asChild className="min-h-[48px] min-w-0 px-2 text-sm sm:px-5 sm:text-base">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(words.place === "menu" ? `See our menu: ${shopUrl}` : `Check out our online shop: ${shopUrl}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">WhatsApp</span>
              </a>
            </Button>
            <Button variant="outline" asChild className="min-h-[48px] min-w-0 px-2 text-sm sm:px-5 sm:text-base">
              <a href={`/${p.username}`} target="_blank" rel="noreferrer"><Eye className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">Open {words.place}</span></a>
            </Button>
          </div>
          <Button variant="ghost" onClick={downloadSvg} className="mt-2 min-h-[44px] max-w-full min-w-0 px-2 text-sm text-muted-foreground sm:px-5 sm:text-base">
            <Download className="h-4 w-4" /> <span className="min-w-0 whitespace-normal break-words text-center leading-tight">Download SVG (for printing)</span>
          </Button>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
            Scans of this code open your {words.place} and are labelled as QR visits in Analytics, so you can
            see how your offline sharing is doing.
          </p>
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-5 sm:p-6">
        <h2 className="text-xl font-bold">Labelled share links</h2>
        <p className="mt-1 text-base leading-relaxed text-muted-foreground">
          Use a labelled link in each place you share your {words.place}. Visits from these links are grouped
          under that source in Analytics — the links all open the same {words.place}.
        </p>
        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="campaign-label">Where will you share it?</Label>
            <div className="relative">
              <select
                id="campaign-label"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                className="h-12 w-full appearance-none rounded-full border border-input bg-card px-4 pr-10 text-base text-foreground"
              >
                {CAMPAIGNS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">▾</span>
            </div>
          </div>
          {campaign === "custom" && (
            <div className="space-y-1.5">
              <Label htmlFor="campaign-custom">Your label</Label>
              <Input id="campaign-custom" value={customLabel} onChange={(e) => setCustomLabel(e.target.value)} placeholder="e.g. market stall banner" maxLength={40} />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 break-all rounded-lg bg-muted px-3 py-2.5 text-sm font-medium">{campaignUrl}</p>
            <Button variant="outline" onClick={() => copyText(campaignUrl, "Labelled link copied")} className="min-h-[44px]"><Copy className="h-4 w-4" /> Copy</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
