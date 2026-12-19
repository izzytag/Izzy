import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  Layers,
  Plus,
  Sparkles,
  Split,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { photoUploadMeta, processCataloguePhoto } from "@/lib/catalogue";
import { FREE_LINK_LIMIT } from "@/lib/themes";
import { proPriceLine } from "@/lib/billing";
import { useRegion } from "@/lib/useRegion";
import { PRODUCT_CATEGORIES } from "@/lib/product-categories";
import { MENU_CATEGORIES, typeWords } from "@/lib/shop-type";
import { createAiCatalogueDraft } from "@/lib/ai-catalogue.functions";
import {
  buildProductInsert,
  capBatch,
  clampSlideIndex,
  dedupeByHash,
  freeSlots,
  groupPhotoUrls,
  MAX_PHOTOS_PER_BATCH,
  MAX_PHOTOS_PER_GROUP,
  newGroup,
  nextSlideIndex,
  prevSlideIndex,
  readyGroups,
  sha256Hex,
  slideIndexAfterRemoval,
  slideIndexAfterSplit,
  slideIndexFromScroll,
  splitForPublish,
  ungroupedPhotos,
  validateGroup,
  type BulkGroup,
  type BulkPhoto,
} from "@/lib/bulk-catalogue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** One reviewed group handed to a custom publish target. */
export type BulkPublishItem = {
  title: string;
  price: string;
  description: string;
  category: string;
  imageUrls: string[];
};

export type BulkCatalogueProps = {
  userId: string;
  /** Product rows already saved (drafts and live). */
  existingItemCount: number;
  /** Position the first newly published product takes (max + 1). */
  nextPosition: number;
  isPro: boolean;
  /** Existing product names, sent to AI as naming-style examples. */
  existingTitles?: string[];
  /** Menu Card shops: category choices (and AI drafts) use menu categories. */
  menuMode?: boolean;
  onPublished: () => void;
  /**
   * Publish somewhere other than the seller's own shop rows —
   * the franchise master menu. When set, Publish hands every
   * ready group to this callback instead of inserting `links`
   * rows, and the Free item limit does not apply (the franchise
   * master menu has no per-dish cap; billing is per outlet).
   * Return how many were published; on error return 0 with a
   * plain-words message and the drafts stay put.
   */
  onPublishGroups?: (items: BulkPublishItem[]) => Promise<{ published: number; error?: string }>;
  /** What one group is called in copy: "product" (default) or "dish". */
  itemNoun?: string;
  /** Where published items go live, for the success message. */
  publishDestination?: string;
};

/**
 * Bulk photo catalogue state and actions, split from the view so the
 * pop-up wrapper can keep this hook mounted while the pop-up itself
 * opens and closes — closing the pop-up never loses uploaded photos,
 * groups or edits made in the same session.
 *
 * Flow: choose many photos at once -> exact duplicates are removed ->
 * either tap photos to group them into one product (up to 4 photos),
 * or tap "Create my catalogue with AI" and AI drafts the groups,
 * names, categories and descriptions -> review one product at a
 * time, edit anything, add a price for every product (AI never sets
 * prices) -> Publish. Drafts are held in local state until Publish,
 * so nothing unfinished counts toward the Free item limit and
 * nothing appears on the public shop before the seller chooses to
 * publish it. If AI is unavailable for any reason, manual grouping
 * carries on exactly as before.
 *
 * Learning loop: when an AI-drafted product is published, one row is
 * written to ai_catalogue_feedback comparing the AI suggestion with
 * the seller's final values (migration 0012, file only until applied;
 * a missing table is a silent no-op).
 */
export function useBulkCatalogue({
  userId,
  existingItemCount,
  nextPosition,
  isPro,
  existingTitles = [],
  menuMode = false,
  onPublished,
  onPublishGroups,
  itemNoun: itemNounProp,
  publishDestination: publishDestinationProp,
}: BulkCatalogueProps) {
  // Category choices follow the page type, same as the Add Product /
  // Add Dish pop-up: menu shops pick from menu categories.
  const categories: readonly string[] = menuMode ? MENU_CATEGORIES : PRODUCT_CATEGORIES;
  // Publish outcome messages follow the page type: dishes on a menu,
  // products on a shop.
  const words = typeWords(menuMode ? "menu" : "shop");
  // Defaults follow page type (dish/menu vs product/shop);
  // franchise callers override both explicitly.
  const itemNoun = itemNounProp ?? words.item;
  const publishDestination = publishDestinationProp ?? `your ${words.place}`;
  const region = useRegion();
  const input = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<BulkPhoto[]>([]);
  const [groups, setGroups] = useState<BulkGroup[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [seenHashes, setSeenHashes] = useState<Set<string>>(new Set());
  const [duplicatesRemoved, setDuplicatesRemoved] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [heldBackNote, setHeldBackNote] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  // Step 1 groups photos; step 2 reviews one product at a time.
  const [step, setStep] = useState<"group" | "edit">("group");
  const [slideIndex, setSlideIndex] = useState(0);
  const slideRowRef = useRef<HTMLDivElement>(null);
  const slideScrollTimer = useRef<number | null>(null);

  const ungrouped = ungroupedPhotos(photos, groups);
  const ready = readyGroups(groups);
  const slots = freeSlots(existingItemCount, isPro);
  // A custom publish target (franchise master menu) has no Free
  // item cap — every ready group can publish.
  const publishable = onPublishGroups ? ready.length : Math.min(ready.length, slots);
  const ungroupedCount = ungrouped.length;

  // Keep the slide index valid whenever products are added, removed
  // or published, and return to the grouping step when none are left.
  useEffect(() => {
    setSlideIndex((i) => clampSlideIndex(i, groups.length));
    if (groups.length === 0) setStep("group");
  }, [groups.length]);

  // When the review step opens (or the product count changes while
  // reviewing), put the slide row on the current product.
  useEffect(() => {
    if (step !== "edit") return;
    const row = slideRowRef.current;
    if (!row) return;
    const frame = window.requestAnimationFrame(() => {
      row.scrollTo?.({ left: slideIndex * row.clientWidth, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frame);
    // slideIndex is read for the target position; re-running on every
    // index change would fight the seller's own swipe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, groups.length]);

  useEffect(
    () => () => {
      if (slideScrollTimer.current) window.clearTimeout(slideScrollTimer.current);
    },
    [],
  );

  function goToSlide(index: number) {
    const target = clampSlideIndex(index, groups.length);
    setSlideIndex(target);
    const row = slideRowRef.current;
    row?.scrollTo?.({ left: target * row.clientWidth, behavior: "smooth" });
  }

  /** Sync the indicator after a swipe settles (trailing debounce, so
   *  a smooth scroll does not flicker through every slide it passes). */
  function onSlideScroll() {
    if (slideScrollTimer.current) window.clearTimeout(slideScrollTimer.current);
    slideScrollTimer.current = window.setTimeout(() => {
      const row = slideRowRef.current;
      if (!row) return;
      setSlideIndex(slideIndexFromScroll(row.scrollLeft, row.clientWidth, groups.length));
    }, 100);
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function uploadFiles(files: FileList) {
    const { kept: picked, droppedCount } = capBatch(Array.from(files));
    if (!picked.length) return;
    if (droppedCount > 0) {
      toast.info(
        `Up to ${MAX_PHOTOS_PER_BATCH} photos at a time — the first ${MAX_PHOTOS_PER_BATCH} were added.`,
      );
    }
    setUploading(true);
    setProgress({ done: 0, total: picked.length });
    try {
      // Hash the original bytes first: exact duplicates are dropped
      // before any upload, so the same photo is never uploaded twice.
      const hashed: { file: File; hash: string | null }[] = [];
      for (const file of picked) {
        let hash: string | null = null;
        try {
          hash = await sha256Hex(await file.arrayBuffer());
        } catch {
          hash = null; // Hashing unavailable — keep the photo, skip dedupe.
        }
        hashed.push({ file, hash });
      }
      // Dedupe against photos already in the draft (and within this
      // pick), but do not mark the new hashes as seen yet: a photo
      // whose upload then fails is not in the draft, and marking it
      // seen would refuse a retry of the same photo as a "duplicate".
      // Hashes are only recorded below, for photos that uploaded.
      const { kept, removedCount } = dedupeByHash(hashed, seenHashes);
      if (removedCount > 0) {
        setDuplicatesRemoved((n) => n + removedCount);
        toast.success(
          `${removedCount} duplicate ${removedCount === 1 ? "photo" : "photos"} removed — the same photo was picked twice.`,
        );
      }
      let done = 0;
      let failed = 0;
      const uploaded: BulkPhoto[] = [];
      for (const { file, hash } of kept) {
        try {
          // Same in-browser pipeline as a single product photo: phone
          // photos are shrunk to at most 1200px and re-encoded (WebP,
          // JPEG fallback) toward ~300KB, instead of being rejected.
          const processed = await processCataloguePhoto(file);
          const meta = photoUploadMeta(processed);
          const path = `${userId}/${crypto.randomUUID()}.${meta.ext}`;
          const { error: uploadError } = await supabase.storage
            .from("catalogue")
            .upload(path, processed, { contentType: meta.contentType });
          if (uploadError) throw uploadError;
          const { data, error: signError } = await supabase.storage
            .from("catalogue")
            .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
          if (signError || !data) throw signError || new Error("Couldn't prepare the photo.");
          uploaded.push({
            id: crypto.randomUUID(),
            hash,
            url: data.signedUrl,
            fileName: file.name,
          });
        } catch (e) {
          failed += 1;
          toast.error(
            e instanceof Error ? e.message : "Couldn't upload a photo. Please try again.",
          );
        }
        done += 1;
        setProgress({ done, total: picked.length });
      }
      if (uploaded.length) {
        setPhotos((prev) => [...prev, ...uploaded]);
        // Only now are these photos in the draft, so only now do
        // their hashes count as seen for duplicate detection.
        setSeenHashes((prev) => {
          const next = new Set(prev);
          for (const photo of uploaded) if (photo.hash) next.add(photo.hash);
          return next;
        });
      }
      if (failed > 0)
        toast.error(`${failed} ${failed === 1 ? "photo" : "photos"} could not be uploaded.`);
    } finally {
      setUploading(false);
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  /**
   * Ask AI to draft the catalogue from the ungrouped photos. On any
   * failure the seller keeps manual grouping — the message says so
   * plainly and nothing is lost.
   */
  async function runAi() {
    if (aiBusy || ungrouped.length === 0) return;
    setAiBusy(true);
    setAiNote(null);
    try {
      const result = await createAiCatalogueDraft({
        data: { photoUrls: ungrouped.map((p) => p.url), existingTitles, menuMode },
      });
      if (!result.ok) {
        // The technical detail goes to the console (for support),
        // never to the seller — they get one plain sentence and the
        // manual path, which always works.
        if (result.detail) console.error(`AI draft failed: ${result.detail}`);
        setAiNote(
          result.reason === "not_configured"
            ? "AI is not switched on yet. Group your photos manually below — everything else works the same."
            : result.reason === "busy"
              ? "AI is busy right now. Group your photos manually below, or try AI again in a few minutes."
              : result.reason === "timeout"
                ? "AI took too long to answer. Try again with fewer photos, or group them manually below."
                : result.reason === "invalid"
                  ? "AI could not read these photos clearly. Group them manually below, or try AI again."
                  : "AI could not build a draft this time. Group your photos manually below, or try AI again in a moment.",
        );
        return;
      }
      const drafted: BulkGroup[] = result.groups.map((g) => ({
        ...newGroup(
          g.photoIndexes.map((i) => ungrouped[i]?.id).filter((id): id is string => Boolean(id)),
        ),
        title: g.title,
        description: g.description,
        category: g.category,
        ai: { title: g.title, description: g.description, category: g.category },
      }));
      setGroups((prev) => [...prev, ...drafted]);
      setSelectedIds([]);
      const covered = new Set(result.groups.flatMap((g) => g.photoIndexes)).size;
      toast.success(
        `AI drafted ${drafted.length} ${drafted.length === 1 ? itemNoun : `${itemNoun}s`} from ${covered} ${covered === 1 ? "photo" : "photos"}. Check each one, add prices, then publish.`,
      );
    } catch {
      setAiNote(
        "AI could not build a draft this time. Group your photos manually below, or try AI again in a moment.",
      );
    } finally {
      setAiBusy(false);
    }
  }

  function groupSelected() {
    if (selectedIds.length === 0) return;
    if (selectedIds.length > MAX_PHOTOS_PER_GROUP) {
      return void toast.error(`Group up to ${MAX_PHOTOS_PER_GROUP} photos into one ${itemNoun}.`);
    }
    setGroups((prev) => [...prev, newGroup(selectedIds)]);
    setSelectedIds([]);
  }

  function addSelectedToGroup(groupId: string) {
    const group = groups.find((g) => g.id === groupId);
    if (!group || selectedIds.length === 0) return;
    const room = MAX_PHOTOS_PER_GROUP - group.photoIds.length;
    if (room <= 0)
      return void toast.error(`Each ${itemNoun} holds up to ${MAX_PHOTOS_PER_GROUP} photos.`);
    const adding = selectedIds.slice(0, room);
    if (adding.length < selectedIds.length) {
      toast.error(
        `Only ${room} more ${room === 1 ? "photo fits" : "photos fit"} in this ${itemNoun}.`,
      );
    }
    setGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, photoIds: [...g.photoIds, ...adding] } : g)),
    );
    setSelectedIds((prev) => prev.filter((id) => !adding.includes(id)));
  }

  function updateGroup(groupId: string, patch: Partial<BulkGroup>) {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, ...patch } : g)));
  }

  function removePhotoFromGroup(groupId: string, photoId: string) {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, photoIds: g.photoIds.filter((id) => id !== photoId) } : g,
      ),
    );
  }

  /** Split a multi-photo group into one product per photo. The first
   *  keeps the name, price and description; the rest start blank with
   *  the same category, ready to edit. */
  function splitGroup(groupId: string) {
    const splitIndex = groups.findIndex((g) => g.id === groupId);
    const group = groups[splitIndex];
    if (!group || group.photoIds.length < 2) return;
    const addedCount = group.photoIds.length - 1;
    setGroups((prev) => {
      const current = prev.find((g) => g.id === groupId);
      if (!current || current.photoIds.length < 2) return prev;
      const singles = current.photoIds.map((photoId, i) =>
        i === 0
          ? { ...current, photoIds: [photoId] }
          : { ...newGroup([photoId]), category: current.category },
      );
      return prev.flatMap((g) => (g.id === groupId ? singles : [g]));
    });
    setSlideIndex((i) =>
      slideIndexAfterSplit(i, splitIndex, addedCount, groups.length + addedCount),
    );
  }

  function ungroup(groupId: string) {
    const removedIndex = groups.findIndex((g) => g.id === groupId);
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    if (removedIndex >= 0)
      setSlideIndex((i) => slideIndexAfterRemoval(i, removedIndex, groups.length - 1));
  }

  function deletePhoto(photoId: string) {
    // Forget the deleted photo's hash too (unless another draft photo
    // still has it), so picking the same photo again after changing
    // your mind is not refused as a duplicate.
    const deleted = photos.find((p) => p.id === photoId);
    if (deleted?.hash && !photos.some((p) => p.id !== photoId && p.hash === deleted.hash)) {
      const { hash } = deleted;
      setSeenHashes((prev) => {
        if (!prev.has(hash)) return prev;
        const next = new Set(prev);
        next.delete(hash);
        return next;
      });
    }
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setSelectedIds((prev) => prev.filter((id) => id !== photoId));
  }

  /** Delete a whole product and its photos from the draft. */
  function deleteProduct(groupId: string) {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;
    group.photoIds.forEach((id) => deletePhoto(id));
    ungroup(groupId);
  }

  /**
   * Learning loop: record what AI suggested vs what the seller finally
   * published. Fire-and-forget — until migration 0012 is applied the
   * table does not exist and this is a silent no-op.
   */
  async function logAiFeedback(group: BulkGroup) {
    if (!group.ai) return;
    try {
      // ai_catalogue_feedback arrives with migration 0012, so it is not
      // in the generated Database types yet — narrow cast, same
      // graceful-degradation pattern as the pre-0011 options fallback.
      const feedbackClient = supabase as unknown as {
        from: (table: string) => {
          insert: (row: Record<string, unknown>) => PromiseLike<{ error: unknown }>;
        };
      };
      await feedbackClient.from("ai_catalogue_feedback").insert({
        user_id: userId,
        ai_name: group.ai.title,
        final_name: group.title.trim(),
        ai_description: group.ai.description,
        final_description: group.description.trim(),
        ai_category: group.ai.category,
        final_category: group.category.trim(),
      });
    } catch {
      // Learning data must never block publishing.
    }
  }

  async function publish() {
    if (publishing) return;
    const readyNow = readyGroups(groups);
    const notReady = groups.length - readyNow.length;
    if (readyNow.length === 0) {
      const firstProblem = groups.map(validateGroup).find(Boolean);
      return void toast.error(
        firstProblem ?? "Add a photo, a name and a price for each product first.",
      );
    }
    const { toPublish, heldBack } = onPublishGroups
      ? { toPublish: readyNow, heldBack: [] as BulkGroup[] }
      : splitForPublish(readyNow, existingItemCount, isPro);
    if (toPublish.length === 0) {
      return void toast.error(
        "Add a photo, a name and a price for each product first.",
      );
    }
    setPublishing(true);
    setHeldBackNote(null);
    let published = 0;
    try {
      if (onPublishGroups) {
        const items: BulkPublishItem[] = toPublish.map((group) => ({
          title: group.title.trim(),
          price: group.price.trim(),
          description: group.description.trim(),
          category: group.category.trim(),
          imageUrls: groupPhotoUrls(group, photos),
        }));
        const result = await onPublishGroups(items);
        if (result.error) toast.error(result.error);
        published = Math.min(result.published, toPublish.length);
        toPublish.slice(0, published).forEach((group) => void logAiFeedback(group));
      }
      for (const [index, group] of (onPublishGroups ? [] : toPublish).entries()) {
        const urls = groupPhotoUrls(group, photos);
        if (urls.length === 0) continue;
        const { error } = await supabase.from("links").insert(
          buildProductInsert({
            userId,
            group,
            imageUrls: urls,
            // Sequential from max+1 so new products land at the end
            // without duplicating an existing position.
            position: nextPosition + index,
          }),
        );
        if (error) {
          const hitLimit = /limit|maximum|free plan/i.test(error.message);
          toast.error(
            hitLimit
              ? "You've reached the free plan limit. Upgrade to Pro to show every item to customers."
              : `Couldn't publish a ${words.item} — please try again.`,
          );
          break;
        }
        published += 1;
        void logAiFeedback(group);
      }
    } finally {
      setPublishing(false);
    }
    if (published === 0) return;
    const publishedIds = new Set(toPublish.slice(0, published).map((g) => g.id));
    setGroups((prev) => prev.filter((g) => !publishedIds.has(g.id)));
    setSelectedIds([]);
    onPublished();
    toast.success(
      `${published} ${published === 1 ? `${itemNoun} is` : `${itemNoun}s are`} now live on ${publishDestination}.`,
    );
    const parts: string[] = [];
    if (notReady > 0)
      parts.push(
        `${notReady} ${notReady === 1 ? `${itemNoun} still needs` : `${itemNoun}s still need`} a name and price and ${notReady === 1 ? "stays" : "stay"} as drafts.`,
      );
    if (heldBack.length > 0)
      parts.push(
        `${heldBack.length} ${heldBack.length === 1 ? `${itemNoun} stays` : `${itemNoun}s stay`} as drafts.`,
      );
    setHeldBackNote(parts.length ? parts.join(" ") : null);
  }

  return {
    region,
    input,
    photos,
    groups,
    selectedIds,
    duplicatesRemoved,
    uploading,
    progress,
    publishing,
    heldBackNote,
    aiBusy,
    aiNote,
    step,
    setStep,
    slideIndex,
    slideRowRef,
    goToSlide,
    onSlideScroll,
    ungrouped,
    ready,
    slots,
    publishable,
    ungroupedCount,
    isPro,
    existingItemCount,
    categories,
    itemNoun,
    hasCustomPublishTarget: Boolean(onPublishGroups),
    toggleSelect,
    uploadFiles,
    runAi,
    groupSelected,
    addSelectedToGroup,
    updateGroup,
    removePhotoFromGroup,
    splitGroup,
    ungroup,
    deletePhoto,
    deleteProduct,
    publish,
  };
}

export type BulkCatalogueState = ReturnType<typeof useBulkCatalogue>;

function BulkProductCard({
  state,
  group,
  index,
}: {
  state: BulkCatalogueState;
  group: BulkGroup;
  index: number;
}) {
  const {
    photos,
    selectedIds,
    categories,
    itemNoun = "product",
    updateGroup,
    removePhotoFromGroup,
    splitGroup,
    ungroup,
    addSelectedToGroup,
    deleteProduct,
  } = state;
  const photoById = new Map(photos.map((p) => [p.id, p]));
  const error = validateGroup(group);
  return (
    <div className="space-y-3 rounded-xl border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">
          {itemNoun === "dish" ? "Dish" : "Product"} {index + 1} · {group.photoIds.length}{" "}
          {group.photoIds.length === 1 ? "photo" : "photos"}
          {group.ai && (
            <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-accent-foreground">
              AI draft
            </span>
          )}
        </p>
        <div className="flex gap-2">
          {group.photoIds.length > 1 && (
            <Button
              size="sm"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => splitGroup(group.id)}
            >
              <Split className="h-4 w-4" /> Split
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="min-h-[44px]"
            onClick={() => ungroup(group.id)}
          >
            Ungroup
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {group.photoIds.map((photoId) => {
          const photo = photoById.get(photoId);
          if (!photo) return null;
          return (
            <div
              key={photoId}
              className="relative aspect-square overflow-hidden rounded-lg border bg-muted"
            >
              <img src={photo.url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removePhotoFromGroup(group.id, photoId)}
                aria-label={`Remove this photo from ${itemNoun} ${index + 1}`}
                className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-background/90 text-muted-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
      {selectedIds.length > 0 && (
        <Button
          size="sm"
          variant="outline"
          className="min-h-[44px]"
          onClick={() => addSelectedToGroup(group.id)}
          disabled={group.photoIds.length >= MAX_PHOTOS_PER_GROUP}
        >
          <Plus className="h-4 w-4" /> Add selected photos to this {itemNoun}
        </Button>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`bulk-title-${group.id}`}>Name</Label>
        <Input
          id={`bulk-title-${group.id}`}
          value={group.title}
          onChange={(e) => updateGroup(group.id, { title: e.target.value })}
          placeholder={
            itemNoun === "dish"
              ? "Dish name, e.g. Paneer Tikka"
              : "Product name, e.g. Chocolate Truffle Cake 500g"
          }
          maxLength={80}
          autoCapitalize="words"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`bulk-price-${group.id}`}>Price</Label>
          <Input
            id={`bulk-price-${group.id}`}
            value={group.price}
            onChange={(e) => updateGroup(group.id, { price: e.target.value })}
            placeholder="Price, e.g. ₹499"
            maxLength={30}
            inputMode="numeric"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`bulk-category-${group.id}`}>Category</Label>
          <select
            id={`bulk-category-${group.id}`}
            value={group.category}
            onChange={(e) => updateGroup(group.id, { category: e.target.value })}
            className="flex h-12 w-full rounded-lg border border-input bg-card px-4 py-2 text-base transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
          >
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            {group.category && !categories.includes(group.category) && (
              <option value={group.category}>{group.category}</option>
            )}
          </select>
          <Input
            aria-label="Or type your own category"
            value={categories.includes(group.category) ? "" : group.category}
            onChange={(e) => updateGroup(group.id, { category: e.target.value.slice(0, 60) })}
            placeholder={
              categories === MENU_CATEGORIES
                ? "Or type your own, e.g. Soups"
                : "Or type your own, e.g. Jeans"
            }
            maxLength={60}
            autoCapitalize="words"
            className="min-h-[44px]"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`bulk-desc-${group.id}`}>Description</Label>
        <Textarea
          id={`bulk-desc-${group.id}`}
          value={group.description}
          onChange={(e) => updateGroup(group.id, { description: e.target.value })}
          placeholder="Full details: sizes, materials, delivery, or what this includes"
          maxLength={4000}
          rows={3}
          autoCapitalize="sentences"
        />
      </div>
      {error && <p className="text-sm text-muted-foreground">{error}</p>}
      <Button
        size="sm"
        variant="ghost"
        className="min-h-[44px] text-muted-foreground"
        onClick={() => deleteProduct(group.id)}
      >
        <Trash2 className="h-4 w-4" /> Delete this {itemNoun} and its photos
      </Button>
    </div>
  );
}

/**
 * One product at a time: a scroll-snap row the seller can swipe,
 * with Previous/Next buttons, a "Product X of Y" indicator and
 * dots. Every card keeps its full edit controls.
 */
export function BulkProductSlides({ state }: { state: BulkCatalogueState }) {
  const { groups, slideIndex, slideRowRef, goToSlide, onSlideScroll, itemNoun = "product" } = state;
  if (groups.length === 0) return null;
  const current = clampSlideIndex(slideIndex, groups.length);
  return (
    <div className="space-y-3">
      <div
        ref={slideRowRef}
        onScroll={onSlideScroll}
        aria-label={`${itemNoun === "dish" ? "Dishes" : "Products"}, one at a time`}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {groups.map((group, index) => (
          <div key={group.id} className="w-full shrink-0 snap-center px-0.5">
            <BulkProductCard state={state} group={group} index={index} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          className="min-h-[44px]"
          onClick={() => goToSlide(prevSlideIndex(current, groups.length))}
          disabled={current === 0}
          aria-label={`Previous ${itemNoun}`}
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <p className="text-sm font-semibold" role="status">
          {itemNoun === "dish" ? "Dish" : "Product"} {current + 1} of {groups.length}
        </p>
        <Button
          variant="outline"
          className="min-h-[44px]"
          onClick={() => goToSlide(nextSlideIndex(current, groups.length))}
          disabled={current === groups.length - 1}
          aria-label={`Next ${itemNoun}`}
        >
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-center">
        {groups.map((group, index) => (
          <button
            key={group.id}
            type="button"
            onClick={() => goToSlide(index)}
            aria-label={`Go to ${itemNoun} ${index + 1}`}
            aria-current={index === current ? "true" : undefined}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center touch-manipulation"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${index === current ? "bg-primary" : "bg-muted-foreground/40"}`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function BulkCatalogueView({ state }: { state: BulkCatalogueState }) {
  const {
    region,
    input,
    photos,
    groups,
    selectedIds,
    duplicatesRemoved,
    uploading,
    progress,
    publishing,
    heldBackNote,
    aiBusy,
    aiNote,
    step,
    setStep,
    ungrouped,
    ready,
    slots,
    publishable,
    ungroupedCount,
    isPro,
    existingItemCount,
    itemNoun,
    hasCustomPublishTarget,
    toggleSelect,
    uploadFiles,
    runAi,
    groupSelected,
    deletePhoto,
    publish,
  } = state;

  return (
    <div className="space-y-5">
      <p className="text-base text-muted-foreground">
        Choose many photos at once. Let AI draft your catalogue, or group the photos yourself. Check
        every {itemNoun}, add prices, then publish. Nothing goes live until you publish.
      </p>

      {step === "group" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => input.current?.click()}
              disabled={uploading}
              className="min-h-[48px]"
            >
              <Upload className="h-4 w-4" />{" "}
              {uploading && progress
                ? `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`
                : "Choose photos"}
            </Button>
            <input
              ref={input}
              hidden
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              aria-label={`Choose ${itemNoun} photos`}
              onChange={(e) => {
                if (e.target.files) void uploadFiles(e.target.files);
              }}
            />
            <p className="text-sm text-muted-foreground">
              Big phone photos are shrunk automatically. Up to {MAX_PHOTOS_PER_BATCH} photos at a
              time, up to {MAX_PHOTOS_PER_GROUP} photos per {itemNoun}.
            </p>
          </div>
          {uploading && progress && (
            <p role="status" className="text-sm text-muted-foreground">
              Uploading photo {Math.min(progress.done + 1, progress.total)} of {progress.total}.
              Please wait — your photos are being prepared.
            </p>
          )}
          {duplicatesRemoved > 0 && (
            <p role="status" className="text-sm text-muted-foreground">
              {duplicatesRemoved} duplicate {duplicatesRemoved === 1 ? "photo" : "photos"} removed —
              the same photo was picked twice.
            </p>
          )}

          {photos.length > 0 && (
            <section>
              <h3 className="font-semibold">Photos not grouped yet ({ungroupedCount})</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Let AI group these into {itemNoun}s and draft names and descriptions, or tap photos
                to group them yourself.
              </p>
              {ungroupedCount > 0 && (
                <Button
                  onClick={() => void runAi()}
                  disabled={aiBusy || uploading}
                  className="mt-3 min-h-[48px] w-full text-base font-semibold"
                >
                  <Sparkles className="h-4 w-4" />{" "}
                  {aiBusy ? "AI is building your catalogue…" : "Create my catalogue with AI"}
                </Button>
              )}
              {aiBusy && (
                <p role="status" className="mt-2 text-sm text-muted-foreground">
                  AI is grouping your photos and drafting names and descriptions. This can take up
                  to a minute — please keep this page open.
                </p>
              )}
              {aiNote && (
                <p
                  role="status"
                  className="mt-2 rounded-xl bg-primary-soft p-3 text-sm text-accent-foreground"
                >
                  {aiNote}
                </p>
              )}
              {ungroupedCount === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  All photos are grouped. Choose more photos, or review your {itemNoun}s below.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {ungrouped.map((photo) => {
                    const order = selectedIds.indexOf(photo.id);
                    const selected = order !== -1;
                    return (
                      <div
                        key={photo.id}
                        className={`relative aspect-square overflow-hidden rounded-lg border bg-muted ${selected ? "ring-2 ring-primary" : ""}`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSelect(photo.id)}
                          aria-pressed={selected}
                          aria-label={
                            selected
                              ? `Deselect photo ${photo.fileName}`
                              : `Select photo ${photo.fileName}`
                          }
                          className="block h-full w-full"
                        >
                          <img src={photo.url} alt="" className="h-full w-full object-cover" />
                          {selected && (
                            <span className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                              {order + 1}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePhoto(photo.id)}
                          aria-label={`Delete photo ${photo.fileName}`}
                          className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-background/90 text-muted-foreground"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <Button
                variant="outline"
                onClick={groupSelected}
                disabled={selectedIds.length === 0 || selectedIds.length > MAX_PHOTOS_PER_GROUP}
                className="mt-3 min-h-[44px]"
              >
                <Layers className="h-4 w-4" /> Group selected into one {itemNoun} (
                {selectedIds.length} selected)
              </Button>
              {selectedIds.length > MAX_PHOTOS_PER_GROUP && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Select up to {MAX_PHOTOS_PER_GROUP} photos for one {itemNoun}.
                </p>
              )}
            </section>
          )}

          {groups.length > 0 && (
            <div className="space-y-2 rounded-xl bg-primary-soft p-4">
              <p className="text-sm text-accent-foreground">
                {groups.length} {groups.length === 1 ? itemNoun : `${itemNoun}s`} grouped. Review
                each one, add prices, then publish.
              </p>
              <Button
                onClick={() => setStep("edit")}
                className="min-h-[48px] w-full text-base font-semibold"
              >
                Review {itemNoun}s ({groups.length})
              </Button>
            </div>
          )}

          {photos.length === 0 && !uploading && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Images className="h-4 w-4" /> No photos yet. Choose photos from your phone to start —
              for example, 20 photos for 10 {itemNoun}s.
            </p>
          )}
        </>
      )}

      {step === "edit" && groups.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" className="min-h-[44px]" onClick={() => setStep("group")}>
              <ArrowLeft className="h-4 w-4" /> Back to photos
            </Button>
            <h3 className="font-semibold">
              Your {itemNoun}s ({groups.length})
            </h3>
          </div>

          <BulkProductSlides state={state} />

          <div className="space-y-2 rounded-xl bg-primary-soft p-4">
            <p className="text-sm text-accent-foreground">
              {isPro || hasCustomPublishTarget
                ? `${ready.length} of ${groups.length} ${groups.length === 1 ? `${itemNoun} is` : `${itemNoun}s are`} ready to publish.`
                : `${publishable} ${publishable === 1 ? itemNoun : `${itemNoun}s`} ready to save. Customers see your first ${FREE_LINK_LIMIT} items on the Free plan.`}
              {groups.length - ready.length > 0 &&
                ` ${groups.length - ready.length} ${groups.length - ready.length === 1 ? `${itemNoun} still needs` : `${itemNoun}s still need`} a name and price.`}
            </p>
            <Button
              onClick={() => void publish()}
              disabled={publishing || ready.length === 0 || publishable === 0}
              className="min-h-[48px] w-full"
            >
              <Check className="h-4 w-4" />{" "}
              {publishing
                ? "Publishing…"
                : `Publish ${publishable} ${publishable === 1 ? itemNoun : `${itemNoun}s`}`}
            </Button>
            {heldBackNote && <p className="text-sm text-accent-foreground">{heldBackNote}</p>}
            {!isPro && !hasCustomPublishTarget && ready.length > slots && (
              <p className="text-sm text-accent-foreground">
                <Link to="/dashboard/upgrade" className="font-semibold underline">
                  Go Pro ({proPriceLine(region)})
                </Link>{" "}
                to show every item to customers.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function BulkCatalogue(props: BulkCatalogueProps) {
  const state = useBulkCatalogue(props);
  return <BulkCatalogueView state={state} />;
}
