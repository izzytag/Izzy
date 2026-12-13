import { useEffect, useRef } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const QR_INK = "#1E2330";

/**
 * Partner personal link card: the shareable /join/<code> link, a
 * QR code of it (ink #1E2330 on white, same pattern as
 * /dashboard/qr), copy, share and QR download. Shown to pending
 * partners (link live during review) and approved partners alike.
 * Rendered locally with the `qrcode` package; nothing is uploaded.
 */
export function PartnerLinkCard({ link, downloadName }: { link: string; downloadName?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, link, {
      errorCorrectionLevel: "M",
      width: 560,
      margin: 2,
      color: { dark: QR_INK, light: "#ffffff" },
    })
      .then(() => {
        // qrcode pins inline style width/height to the bitmap size
        // (560px), which overrides responsive CSS and overflows
        // phone screens. Clear it so CSS sizes the canvas; the
        // 560px bitmap (PNG download) is unaffected.
        const c = canvasRef.current;
        if (c) {
          c.style.width = "";
          c.style.height = "";
        }
      })
      .catch(() => {});
  }, [link]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Partner link copied");
    } catch {
      toast.error("Couldn't copy — long-press the link to copy it");
    }
  }

  async function shareLink() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: "Izzy Partner",
          text: "Create your free menu card or online shop on Izzy — one link, no app needed.",
          url: link,
        });
        return;
      } catch {
        return; // user closed the share sheet — not an error
      }
    }
    await copyLink();
  }

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${downloadName || "izzy-partner"}-qr.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  }

  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-bold">Your personal link</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Share this link or QR code with restaurants and shops. Anyone who signs up through it is recorded as your
        customer.
      </p>
      <div className="mt-4 flex justify-center">
        <div className="w-fit max-w-full rounded-3xl border-2 border-[#1E2330] bg-white p-4">
          <canvas
            ref={canvasRef}
            className="block aspect-square h-auto w-52 max-w-full"
            role="img"
            aria-label={`QR code linking to ${link}`}
          />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 select-all break-all rounded-lg bg-muted px-3 py-2.5 text-sm leading-relaxed">{link}</code>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={copyLink} className="min-h-[48px] min-w-0 px-2 text-sm">
          <Copy className="h-4 w-4" /> <span className="min-w-0 truncate">Copy link</span>
        </Button>
        <Button variant="outline" onClick={shareLink} className="min-h-[48px] min-w-0 px-2 text-sm">
          <Share2 className="h-4 w-4" /> <span className="min-w-0 truncate">Share</span>
        </Button>
        <Button variant="outline" onClick={downloadPng} className="min-h-[48px] min-w-0 px-2 text-sm">
          <Download className="h-4 w-4" /> <span className="min-w-0 truncate">Download QR</span>
        </Button>
      </div>
    </section>
  );
}
