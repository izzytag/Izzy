import { PublicProfile, type PublicData } from "./PublicProfile";
import { type ThemeId } from "@/lib/themes";

/**
 * Preview: a phone frame around the seller's real storefront — the
 * shop page is the only public page, so there is no view switching.
 * The frame is a static illustration of the shop: no floating
 * WhatsApp button renders inside it (the live shop shows the
 * button; in the frame it would cover catalogue cards).
 */
export function PhonePreview(props: { data: PublicData; theme: ThemeId; showBranding: boolean; isPro?: boolean | undefined; shopNameHeading?: boolean | undefined; large?: boolean | undefined; savedOrderBar?: boolean | undefined }) {
  const { data, theme, showBranding, isPro, shopNameHeading, large, savedOrderBar } = props;
  return (
    <div className={`mx-auto w-full ${large ? "max-w-[360px]" : "max-w-[300px]"}`}>
      <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Preview
      </p>
      <div className={`relative overflow-hidden rounded-[2.5rem] border-8 border-foreground shadow-soft ${large ? "h-[640px]" : "h-[560px]"}`}>
        <div className="h-full touch-manipulation overflow-y-auto overscroll-contain">
          <PublicProfile
            data={data}
            theme={theme}
            showBranding={showBranding}
            isPro={isPro}
            compact
            categoryTabsInPreview
            cartInPreview
            shopNameHeading={shopNameHeading}
          />
          {savedOrderBar ? (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex min-h-[52px] items-center justify-between rounded-full bg-foreground px-5 text-sm font-semibold text-background shadow-soft">
              <span>Saved order</span>
              <span>Show at counter</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
