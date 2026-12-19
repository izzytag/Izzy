import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/posthog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CatalogueDetails, CataloguePhotos } from "@/components/CatalogueEditor";
import { sanitizeOptionLabel, sanitizeOptions } from "@/lib/product-categories";
import { alignOptionPrices } from "@/lib/option-prices";
import { MENU_CATEGORIES } from "@/lib/shop-type";
import { useIsMobile } from "@/hooks/use-mobile";
import type { LinkRow } from "@/components/DashboardLinkItem";

export type ProductFormData = {
  title: string;
  price: string | null;
  description: string | null;
  image_urls: string[];
  category: string | null;
  option_label: string | null;
  options: string[];
  option_prices: string[];
};

type FormState = {
  title: string;
  price: string;
  desc: string;
  images: string[];
  category: string;
  optionLabel: string;
  options: string[];
  optionPrices: string[];
};

const EMPTY: FormState = { title: "", price: "", desc: "", images: [], category: "", optionLabel: "", options: [], optionPrices: [] };

function fromLink(link: LinkRow): FormState {
  return {
    title: link.title,
    price: link.price ?? "",
    desc: link.description ?? "",
    images: link.image_urls ?? [],
    category: link.category ?? "",
    optionLabel: link.option_label ?? "",
    options: link.options ?? [],
    optionPrices: link.option_prices ?? [],
  };
}

/** Turn the form fields into the exact values saved to the row.
 *  Options without a name are dropped, matching the old inline
 *  editor, so a half-built option never reaches the shop page. */
export function buildProductData(s: FormState): ProductFormData {
  const cleanOptions = sanitizeOptions(s.options);
  const cleanLabel = cleanOptions.length > 0 ? sanitizeOptionLabel(s.optionLabel) : null;
  const price = s.price.trim().slice(0, 30) || null;
  return {
    title: s.title.trim().slice(0, 80),
    price,
    description: s.desc.trim().slice(0, 4000) || null,
    image_urls: s.images,
    category: s.category.trim().slice(0, 60) || null,
    option_label: cleanLabel,
    options: cleanLabel ? cleanOptions : [],
    // Variation prices follow the sanitised choices; a blank or
    // unusable price falls back to the base price at save time.
    option_prices: cleanLabel ? alignOptionPrices(cleanOptions, s.options, s.optionPrices, price) : [],
  };
}

/**
 * Add / edit product pop-up — bottom sheet on phone, dialog on
 * desktop. Nothing is saved until Save is tapped: a new product
 * creates no row while the pop-up is open, and Cancel leaves
 * nothing behind. Photos upload to storage when picked (as
 * before), so cancelling after picking photos can leave unused
 * photo files, but never a product row. The Live/Hidden toggle
 * stays on the product card; Delete lives here, two-step, away
 * from Save.
 */
export function ProductFormPopup({ open, onOpenChange, userId, link, onSaveNew, onSaveEdit, onDelete, menuMode }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  /** null = add a new product; a row = edit that product. */
  link: LinkRow | null;
  onSaveNew: (data: ProductFormData) => void;
  onSaveEdit: (id: string, data: ProductFormData) => void;
  onDelete: (id: string) => void;
  /** Menu Card mode: "Add Dish" wording + menu section categories. */
  menuMode?: boolean | undefined;
}) {
  const isMobile = useIsMobile();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [photosUploading, setPhotosUploading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteTimer = useRef<number | null>(null);

  // Fresh form every time the pop-up opens (or switches to a
  // different dish), from the saved row when editing, so a photo
  // saved earlier shows correctly. Keyed by dish id, not the link
  // object: franchise callers rebuild that object on every parent
  // render, and a background refetch re-rendering the page under
  // the open pop-up must not wipe unsaved edits.
  const formDishRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      formDishRef.current = null;
      return;
    }
    const dishKey = link?.id ?? "__new__";
    if (formDishRef.current === dishKey) return;
    formDishRef.current = dishKey;
    setForm(link ? fromLink(link) : EMPTY);
    setConfirmingDelete(false);
  }, [open, link]);

  useEffect(() => () => {
    if (deleteTimer.current) window.clearTimeout(deleteTimer.current);
  }, []);

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  function save() {
    if (!form.title.trim()) return void toast.error("Add a title");
    const data = buildProductData(form);
    if (link) onSaveEdit(link.id, data);
    else { track("add_dish", { menu: Boolean(menuMode) }); onSaveNew(data); }
    onOpenChange(false);
  }

  // Delete is two-step: the first tap arms "Confirm delete?"
  // (disarms itself after a few seconds); only the second deletes.
  function handleDelete() {
    if (!link) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      if (deleteTimer.current) window.clearTimeout(deleteTimer.current);
      deleteTimer.current = window.setTimeout(() => setConfirmingDelete(false), 4000);
      return;
    }
    if (deleteTimer.current) window.clearTimeout(deleteTimer.current);
    onDelete(link.id);
    onOpenChange(false);
  }

  const noun = menuMode ? "dish" : "product";
  const title = link ? `Edit ${noun}` : menuMode ? "Add Dish" : "Add product";

  const body = (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">{menuMode ? "Dish photos" : "Product photos"}</p>
        <CataloguePhotos userId={userId} images={form.images} onImages={(v) => set({ images: v })} onUploadingChange={setPhotosUploading} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="product-name">{menuMode ? "Dish name" : "Product name"}</Label>
        <Input id="product-name" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder={menuMode ? "Dish name" : "Product name"} maxLength={80} autoCapitalize="words" enterKeyHint="next" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="product-price">Price</Label>
        <Input id="product-price" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="Price, e.g. ₹499" maxLength={30} inputMode="numeric" autoComplete="off" enterKeyHint="next" />
        {!form.price.trim() && (
          <p className="text-sm text-muted-foreground">Add a price — {menuMode ? "dishes" : "products"} without a price get fewer orders.</p>
        )}
      </div>
      <CatalogueDetails
        categories={menuMode ? MENU_CATEGORIES : undefined}
        category={form.category} onCategory={(v) => set({ category: v })}
        optionLabel={form.optionLabel} onOptionLabel={(v) => set({ optionLabel: v })}
        options={form.options} onOptions={(v) => set({ options: v })}
        optionPrices={form.optionPrices} onOptionPrices={(v) => set({ optionPrices: v })}
        basePrice={form.price}
        description={form.desc} onDescription={(v) => set({ desc: v })}
      />
      {link && (
        <div className="border-t pt-3">
          {confirmingDelete ? (
            <button type="button" onClick={handleDelete} onBlur={() => setConfirmingDelete(false)}
              className="flex min-h-[44px] items-center rounded-full bg-destructive px-4 text-sm font-semibold text-destructive-foreground touch-manipulation">
              Confirm delete?
            </button>
          ) : (
            <button type="button" onClick={handleDelete}
              className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted-foreground touch-manipulation hover:text-destructive">
              <Trash2 className="h-4 w-4" /> Delete {noun}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const actions = (
    <>
      <Button className="min-h-[52px] flex-1 text-base font-semibold" onClick={save} disabled={photosUploading}>
        <Check className="h-4 w-4" /> {photosUploading ? "Uploading photos…" : `Save ${noun}`}
      </Button>
      <Button variant="outline" className="min-h-[52px] px-5" onClick={() => onOpenChange(false)}>
        <X className="h-4 w-4" /> Cancel
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh]">
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">{body}</div>
          <DrawerFooter className="border-t">
            <div className="flex gap-2">{actions}</div>
            {!link && <p className="text-center text-sm text-muted-foreground">Nothing is saved until you tap Save {noun}.</p>}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{body}</div>
        <DialogFooter className="flex-row gap-2 border-t pt-3">
          {actions}
        </DialogFooter>
        {!link && <p className="text-center text-sm text-muted-foreground">Nothing is saved until you tap Save {noun}.</p>}
      </DialogContent>
    </Dialog>
  );
}
