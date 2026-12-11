import { groupMenuDishesByCategory, type MenuPreviewDish } from "@/lib/franchise";
import { Badge } from "@/components/ui/badge";

/**
 * Live preview of a menu, exactly as a customer sees it: dishes
 * with photos and prices, grouped by category. It renders from
 * the dishes it is given, so it updates the moment a dish is
 * added, edited or removed — and a dish still being typed shows
 * up as a "Draft — not saved yet" row while the owner types.
 * Used for the master menu on the Menu items tab and for one
 * outlet's menu (master dishes + that outlet's own dishes) in
 * the outlet view.
 */
export function FranchiseMenuPreview({
  franchiseName,
  dishes,
  heading = "How customers will see it",
}: {
  franchiseName: string;
  dishes: MenuPreviewDish[];
  heading?: string;
}) {
  const groups = groupMenuDishesByCategory(dishes);
  return (
    <section
      data-testid="franchise-menu-preview"
      aria-label="Menu preview"
      className="rounded-xl border bg-card p-5"
    >
      <h2 className="font-bold">{heading}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Live preview — it updates as you add, edit or remove dishes. This is what customers see on
        the menu page.
      </p>
      {groups.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No dishes yet. Add your first dish and it will show here.
        </p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl border bg-background">
          <div className="border-b px-4 py-4 text-center">
            <p className="text-lg font-bold leading-tight">{franchiseName}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">Menu</p>
          </div>
          {groups.map((group) => (
            <div key={group.category} className="border-b px-4 py-4 last:border-b-0">
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                {group.category}
              </h3>
              <ul className="mt-3 space-y-3">
                {group.dishes.map((dish) => (
                  <li key={dish.id} className="flex min-h-[64px] items-center gap-3">
                    {dish.image ? (
                      <img
                        src={dish.image}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-muted text-xl font-bold text-muted-foreground"
                      >
                        {dish.name.charAt(0).toUpperCase() || "?"}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {dish.name}{" "}
                        {dish.source === "draft" ? (
                          <Badge variant="secondary">Draft — not saved yet</Badge>
                        ) : dish.source === "outlet" ? (
                          <Badge variant="secondary">Only at this outlet</Badge>
                        ) : null}
                      </span>
                      {dish.description ? (
                        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                          {dish.description}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 font-semibold">{dish.price}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
