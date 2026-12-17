import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MENU_LOOKS, menuLookOf, withMenuLook, type MenuLook } from "@/lib/profile-identity";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/posthog";

/**
 * Menu look choice in Preview (Mukesh, 2026-12-17): the owner
 * taps Photo / Pinterest / Grid / List, the preview below
 * changes at once, and Save applies the same look to the
 * customer menu. Saved in profiles.socials JSON (menu_look),
 * no migration. For Multiple restaurants this is the
 * head-office profile, so every outlet menu follows it.
 */
export function useMenuLookDraft(socials: Record<string, string> | null | undefined) {
  const saved = menuLookOf(socials);
  const [draft, setDraft] = useState<MenuLook>(saved);
  useEffect(() => setDraft(saved), [saved]);
  return { saved, draft, setDraft };
}

export function MenuLookPicker({
  draft,
  saved,
  onChange,
  userId,
  socials,
  onSaved,
  label = "Menu look",
}: {
  draft: MenuLook;
  saved: MenuLook;
  onChange: (look: MenuLook) => void;
  userId?: string;
  socials?: Record<string, string> | null;
  onSaved?: () => void;
  label?: string;
}) {
  const [saving, setSaving] = useState(false);
  const dirty = draft !== saved;

  async function save() {
    if (!userId) {
      toast.error("Could not save. Please sign in again.");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ socials: withMenuLook(socials, draft) })
        .eq("id", userId);
      if (error) throw error;
      track("preview_look_save", { look: draft });
      toast.success("Look saved. Customers now see this menu look.");
      onSaved?.();
    } catch {
      toast.error("Could not save the look. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label={label} className="rounded-xl border bg-card p-5">
      <h2 className="font-bold">{label}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Choose how customers see your menu. The preview changes now; tap Save to apply it.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={label}>
        {MENU_LOOKS.map(({ value, label: text }) => (
          <button
            key={value}
            type="button"
            aria-pressed={draft === value}
            onClick={() => onChange(value)}
            className={`min-h-[48px] rounded-full border px-3 text-base font-semibold ${
              draft === value
                ? "border-[#1E2330] bg-[#1E2330] text-[#D2E823]"
                : "bg-card text-muted-foreground"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
      {dirty && (
        <Button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="mt-3 min-h-[52px] w-full rounded-full bg-[#1E2330] text-base font-bold text-[#D2E823] hover:bg-[#1E2330]/90"
        >
          {saving ? "Saving…" : "Save look"}
        </Button>
      )}
    </section>
  );
}
