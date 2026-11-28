import { X } from "lucide-react";
import {
  BulkCatalogueView,
  useBulkCatalogue,
  type BulkCatalogueProps,
} from "@/components/BulkCatalogue";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Bulk photo catalogue pop-up — bottom sheet on phone, dialog on
 * desktop, same pattern as the Add product pop-up.
 *
 * The catalogue state lives in this wrapper (useBulkCatalogue stays
 * mounted for as long as the Products page is open), so closing and
 * reopening the pop-up in the same session keeps every uploaded
 * photo, group and edit. Only the visible sheet mounts and
 * unmounts. Nothing is saved to the shop until Publish is tapped
 * inside.
 */
export function BulkCataloguePopup({
  open,
  onOpenChange,
  ...bulkProps
}: BulkCatalogueProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const state = useBulkCatalogue(bulkProps);
  const body = <BulkCatalogueView state={state} />;

  const closeButton = (
    <button
      type="button"
      onClick={() => onOpenChange(false)}
      aria-label="Close bulk upload"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground touch-manipulation hover:text-foreground"
    >
      <X className="h-5 w-5" />
    </button>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh]">
          <DrawerHeader className="flex flex-row items-center justify-between text-left">
            <DrawerTitle>Upload photos in bulk</DrawerTitle>
            {closeButton}
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Upload photos in bulk</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{body}</div>
      </DialogContent>
    </Dialog>
  );
}
