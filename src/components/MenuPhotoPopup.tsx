import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, CheckCircle2, ImagePlus, Plus, QrCode, Sparkles, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { photoUploadMeta, processCataloguePhoto } from "@/lib/catalogue";
import { createMenuFromPhoto } from "@/lib/menu-photo.functions";
import {
  MENU_PHOTO_MAX,
  SAMPLE_MENU_DISHES,
  type MenuPhotoDish,
} from "@/lib/menu-photo";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/posthog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type MenuPhotoPublishDish = MenuPhotoDish & { price: string };

/**
 * Photo se Menu pop-up (Mukesh, 2026-12-15): click/upload 1–4
 * photos of the printed menu card, AI reads it into an editable
 * draft (yellow = confirm this price), owner edits/deletes, then
 * Publish is the only tap that saves. No dish photos needed —
 * published dishes show in clean list format until photos are
 * added. AI failure falls back to manual entry; a labelled sample
 * draft shows the shape without a photo.
 */
export function MenuPhotoPopup({
  open,
  onOpenChange,
  userId,
  onPublish,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  onPublish: (
    dishes: MenuPhotoPublishDish[],
  ) => Promise<{ published: number; error?: string }>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [reading, setReading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [dishes, setDishes] = useState<MenuPhotoDish[]>([]);
  const [dishUploading, setDishUploading] = useState<number | null>(null);
  // After Publish the owner needs one obvious next step (share the
  // QR code), not just a toast that disappears — success state
  // stays until they tap through or Done.
  const [publishedCount, setPublishedCount] = useState<number | null>(null);

  async function uploadFiles(files: FileList) {
    const picked = Array.from(files).slice(0, MENU_PHOTO_MAX - photoUrls.length);
    if (!picked.length) {
      toast.info(`Up to ${MENU_PHOTO_MAX} menu photos.`);
      return;
    }
    track("menu_photo_start", { photos: picked.length });
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of picked) {
        const processed = await processCataloguePhoto(file);
        const meta = photoUploadMeta(processed);
        const path = `${userId}/menu-${crypto.randomUUID()}.${meta.ext}`;
        const { error } = await supabase.storage
          .from("catalogue")
          .upload(path, processed, { contentType: meta.contentType });
        if (error) throw error;
        const { data, error: signError } = await supabase.storage
          .from("catalogue")
          .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        if (signError || !data) throw signError || new Error("Could not prepare the photo.");
        urls.push(data.signedUrl);
      }
      setPhotoUrls((prev) => [...prev, ...urls].slice(0, MENU_PHOTO_MAX));
      setNote(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload that photo.");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  async function readMenu() {
    if (!photoUrls.length || reading) return;
    setReading(true);
    setNote(null);
    try {
      const result = await createMenuFromPhoto({ data: { photoUrls } });
      if (!result.ok) {
        if (result.detail) console.error(`Menu photo AI failed: ${result.detail}`);
        setNote(
          result.reason === "not_configured"
            ? "AI is not switched on yet. Add dishes manually below, or try the sample draft."
            : result.reason === "busy"
              ? "AI is busy right now. Try again in a few minutes, or add dishes manually below."
              : result.reason === "timeout"
                ? "AI took too long. Try one clear menu photo, or add dishes manually below."
                : "AI could not read this menu photo clearly. Try a straighter, brighter photo, or add dishes manually below.",
        );
        return;
      }
      track("menu_photo_draft", { dishes: result.dishes.length });
      setDishes(result.dishes);
      const check = result.dishes.filter((d) => d.confidence === "check").length;
      setNote(
        `AI read ${result.dishes.length} dishes. Check every name and price before publishing${check ? ` — ${check} marked yellow need your confirmation` : ""}.`,
      );
    } catch {
      setNote("Could not reach AI. Check your connection, or add dishes manually below.");
    } finally {
      setReading(false);
    }
  }

  // Per-dish photo upload in the draft (add / change / remove
  // before publish). Same catalogue bucket + processing as the
  // menu-card photos; a dish with a photo publishes as a photo
  // card, without one it stays a clean list row.
  async function uploadDishPhoto(index: number, file: File) {
    setDishUploading(index);
    try {
      const processed = await processCataloguePhoto(file);
      const meta = photoUploadMeta(processed);
      const path = `${userId}/dish-${crypto.randomUUID()}.${meta.ext}`;
      const { error } = await supabase.storage
        .from("catalogue")
        .upload(path, processed, { contentType: meta.contentType });
      if (error) throw error;
      const { data, error: signError } = await supabase.storage
        .from("catalogue")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (signError || !data) throw signError || new Error("Could not prepare the photo.");
      patch(index, { imageUrls: [data.signedUrl] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload that photo.");
    } finally {
      setDishUploading(null);
    }
  }

  function patch(index: number, change: Partial<MenuPhotoDish>) {
    setDishes((prev) =>
      prev.map((d, i) => {
        if (i !== index) return d;
        const next = { ...d, ...change };
        if (change.price !== undefined && change.price?.trim()) {
          next.priceUnclear = false;
          next.confidence = "high";
        }
        return next;
      }),
    );
  }

  async function publish() {
    // A Half/Full dish may have no single base price — its size
    // prices are the prices. It must still publish (base price
    // stays empty, like the manual dish form allows); filtering
    // on base price alone silently dropped such dishes while the
    // success screen implied the whole draft went live.
    const hasPrice = (d: MenuPhotoDish) =>
      Boolean(d.price?.trim()) || d.optionPrices.some((p) => p.trim());
    const titled = dishes.filter((d) => d.title.trim());
    const ready = titled.filter(hasPrice);
    const priceless = titled.filter((d) => !hasPrice(d));
    if (!ready.length) {
      toast.error("Add a name and price for at least one dish first.");
      return;
    }
    if (priceless.length) {
      // Never silently drop a draft dish: keep the whole draft
      // until the owner prices or deletes the unclear dishes.
      toast.error(
        `${priceless.length} ${priceless.length === 1 ? "dish has" : "dishes have"} no price yet (${priceless
          .map((d) => d.title.trim())
          .join(", ")}). Add the price or delete ${priceless.length === 1 ? "it" : "them"}, then publish.`,
      );
      return;
    }
    setPublishing(true);
    try {
      const result = await onPublish(
        ready.map((d) => ({ ...d, title: d.title.trim(), price: d.price?.trim() ?? "" })),
      );
      if (result.error) toast.error(result.error);
      if (result.published > 0) {
        track("menu_photo_publish", { dishes: result.published });
        setDishes([]);
        setPhotoUrls([]);
        setNote(null);
        setPublishedCount(result.published);
      }
    } finally {
      setPublishing(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) setPublishedCount(null);
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-32px)] w-[calc(100vw-24px)] max-w-[calc(100vw-24px)] overflow-y-auto rounded-[24px] p-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{publishedCount ? "Your menu is live" : "Create menu from photo"}</DialogTitle>
        </DialogHeader>
        {publishedCount ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-green-600" aria-hidden />
            <p className="text-base leading-relaxed">
              {publishedCount} {publishedCount === 1 ? "dish is" : "dishes are"} now on your
              menu. Add dish photos any time — until then they show in clean list format.
            </p>
            <p className="text-base font-semibold leading-relaxed">
              Next: put your QR code where customers can scan it — on tables, at the counter,
              or on WhatsApp.
            </p>
            <Button
              asChild
              className="min-h-[52px] w-full bg-[#1E2330] text-base font-bold text-[#D2E823] hover:bg-[#1E2330]/90"
            >
              <a href="/dashboard/qr">
                <QrCode className="h-5 w-5" /> Get my QR code
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-[48px] w-full text-base font-semibold"
              onClick={() => handleOpenChange(false)}
            >
              Done
            </Button>
          </div>
        ) : (
          <>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Click photos of your printed menu card (up to {MENU_PHOTO_MAX}). AI reads the
          dishes and prices into a draft. You check, edit, then publish. No dish photos
          needed — your menu shows in clean list format.
        </p>

        {/* Mukesh 2026-12-16: both options — click a photo now, or
            upload menu images already in the phone gallery. The
            gallery picker must not force the camera. */}
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          aria-label="Take menu card photo"
          onChange={(e) => {
            if (e.target.files) void uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-label="Upload menu card photos from gallery"
          onChange={(e) => {
            if (e.target.files) void uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {photoUrls.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {photoUrls.map((url, i) => (
              <img
                key={url}
                src={url}
                alt={`Menu card photo ${i + 1}`}
                className="h-20 w-16 rounded-xl object-cover"
              />
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-[52px] text-base font-semibold"
            disabled={uploading || photoUrls.length >= MENU_PHOTO_MAX}
            onClick={() => cameraInput.current?.click()}
          >
            <Camera className="h-4 w-4" />
            {uploading ? "Uploading…" : "Take photo"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-[52px] text-base font-semibold"
            disabled={uploading || photoUrls.length >= MENU_PHOTO_MAX}
            onClick={() => input.current?.click()}
          >
            <ImagePlus className="h-4 w-4" />
            Upload from gallery
          </Button>
          <Button
            type="button"
            className="min-h-[52px] bg-[#1E2330] text-base font-bold text-[#D2E823] hover:bg-[#1E2330]/90"
            disabled={reading || photoUrls.length === 0}
            onClick={() => void readMenu()}
          >
            <Sparkles className="h-4 w-4" />
            {reading ? "AI is reading your menu…" : "Read menu with AI"}
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="min-h-[44px] justify-start px-2 text-sm font-semibold"
          onClick={() => {
            setDishes(SAMPLE_MENU_DISHES.map((d) => ({ ...d })));
            setNote("Sample draft — this is how AI-read dishes look. Edit or delete, then publish only your real dishes.");
          }}
        >
          See a sample draft
        </Button>
        {note && (
          <p role="status" className="rounded-xl bg-primary-soft p-3 text-sm leading-relaxed text-accent-foreground">
            {note}
          </p>
        )}

        {dishes.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-bold">Check your menu draft ({dishes.length})</h3>
            {dishes.map((dish, i) => (
              <section
                key={`${dish.title}-${i}`}
                aria-label={`Draft dish ${dish.title}`}
                className={`space-y-2 rounded-2xl border p-3 ${dish.confidence === "check" ? "border-amber-400 bg-amber-50" : "bg-card"}`}
              >
                {dish.confidence === "check" && (
                  <p className="text-sm font-semibold text-amber-800">
                    Please confirm — price was not clear in the photo.
                  </p>
                )}
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <div className="space-y-1">
                    <Label htmlFor={`menu-photo-title-${i}`}>Dish name</Label>
                    <Input
                      id={`menu-photo-title-${i}`}
                      enterKeyHint="next"
                      value={dish.title}
                      maxLength={80}
                      autoCapitalize="words"
                      className="min-h-[48px] text-base"
                      onChange={(e) => patch(i, { title: e.target.value })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Delete ${dish.title}`}
                    className="mt-6 min-h-[48px] min-w-[48px] text-destructive"
                    onClick={() => setDishes((prev) => prev.filter((_, x) => x !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor={`menu-photo-price-${i}`}>Price</Label>
                    <Input
                      id={`menu-photo-price-${i}`}
                      enterKeyHint="next"
                      value={dish.price ?? ""}
                      placeholder="₹249"
                      inputMode="numeric"
                      className="min-h-[48px] text-base"
                      onChange={(e) => patch(i, { price: e.target.value || null })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`menu-photo-category-${i}`}>Category</Label>
                    <Input
                      id={`menu-photo-category-${i}`}
                      enterKeyHint="next"
                      value={dish.category}
                      maxLength={60}
                      autoCapitalize="words"
                      className="min-h-[48px] text-base"
                      onChange={(e) => patch(i, { category: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor={`menu-photo-veg-${i}`}>Veg / Non-veg</Label>
                    <select
                      id={`menu-photo-veg-${i}`}
                      value={dish.veg ?? ""}
                      className="h-12 w-full rounded-full border border-input bg-card px-4 text-base"
                      onChange={(e) =>
                        patch(i, {
                          veg: (e.target.value || null) as MenuPhotoDish["veg"],
                        })
                      }
                    >
                      <option value="">Not sure</option>
                      <option value="veg">Veg</option>
                      <option value="non-veg">Non-veg</option>
                      <option value="egg">Egg</option>
                    </select>
                  </div>
                  {dish.options.length > 0 && (
                    <p className="self-end pb-2 text-sm text-muted-foreground">
                      {dish.optionLabel}: {dish.options.map((o, x) => `${o} ${dish.optionPrices[x] || "price?"}`).join(" · ")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {dish.imageUrls?.[0] ? (
                    <img src={dish.imageUrls[0]} alt={`${dish.title || "Dish"} photo`} className="h-16 w-16 rounded-xl object-cover" />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-muted text-muted-foreground"><ImagePlus className="h-5 w-5" /></span>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <label htmlFor={`menu-photo-dish-img-${i}`} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-semibold">
                      {dishUploading === i ? "Uploading…" : dish.imageUrls?.[0] ? "Change photo" : "Upload image"}
                    </label>
                    <input
                      id={`menu-photo-dish-img-${i}`}
                      type="file"
                      accept="image/*"
                      hidden
                      aria-label={`Upload image for ${dish.title || "dish"}`}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadDishPhoto(i, f);
                        e.target.value = "";
                      }}
                    />
                    <label htmlFor={`menu-photo-dish-cam-${i}`} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-semibold">
                      Take photo
                    </label>
                    <input
                      id={`menu-photo-dish-cam-${i}`}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      hidden
                      aria-label={`Take photo for ${dish.title || "dish"}`}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadDishPhoto(i, f);
                        e.target.value = "";
                      }}
                    />
                    {dish.imageUrls?.[0] && (
                      <Button type="button" variant="ghost" className="min-h-[44px] text-destructive" aria-label={`Remove photo for ${dish.title}`} onClick={() => patch(i, { imageUrls: [] })}>
                        <X className="h-4 w-4" /> Remove
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">Photo optional — no photo means clean list format.</p>
              </section>
            ))}
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="min-h-[48px] w-full text-base font-semibold"
          onClick={() =>
            setDishes((prev) => [
              ...prev,
              {
                title: "",
                category: "Menu",
                price: null,
                description: "",
                veg: null,
                optionLabel: "",
                options: [],
                optionPrices: [],
                confidence: "check",
                priceUnclear: true,
                imageUrls: [],
              },
            ])
          }
        >
          <Plus className="h-4 w-4" /> Add a dish manually
        </Button>
        <Button
          type="button"
          className="min-h-[52px] w-full bg-[#1E2330] text-base font-bold text-[#D2E823] hover:bg-[#1E2330]/90"
          disabled={publishing || dishes.length === 0}
          onClick={() => void publish()}
        >
          {publishing ? "Publishing…" : "Publish menu"}
        </Button>
        <p className="text-sm text-muted-foreground">
          Nothing is saved until you tap Publish menu. Dishes without a price stay in the draft.
        </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
