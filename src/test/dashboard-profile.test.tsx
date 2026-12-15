import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { removeFranchiseOutlet, updateFranchise, profileUpdate, storageUpload, createSignedUrl } =
  vi.hoisted(() => ({
    removeFranchiseOutlet: vi.fn(async () => ({ ok: true as const })),
    updateFranchise: vi.fn(async () => ({ ok: true as const })),
    profileUpdate: vi.fn(async () => ({ error: null as { message: string } | null })),
    storageUpload: vi.fn(async (..._args: unknown[]) => ({ error: null as { message: string } | null })),
    createSignedUrl: vi.fn(async (..._args: unknown[]) => ({ data: { signedUrl: "https://example.com/logo.jpg" } })),
  }));

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/lib/franchise.functions", () => ({ removeFranchiseOutlet, updateFranchise }));
vi.mock("@/lib/catalogue", () => ({
  processCataloguePhoto: vi.fn(async (f: File) => f),
  photoUploadMeta: vi.fn(() => ({ ext: "jpg", contentType: "image/jpeg" })),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (values: unknown) => ({
        eq: () => profileUpdate(values),
      }),
    }),
    storage: { from: () => ({ upload: storageUpload, createSignedUrl }) },
  },
}));
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({
      children,
      to,
      className,
      onClick,
    }: {
      children?: React.ReactNode;
      to?: string;
      className?: string;
      onClick?: () => void;
    }) => (
      <a href={to ?? "#"} className={className} onClick={onClick}>
        {children}
      </a>
    ),
  };
});

import { DashboardProfile } from "@/components/DashboardProfile";

function renderProfile() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <DashboardProfile
        name="Being"
        userId="owner-1"
        category="Restaurant"
        socials={{ instagram: "being" }}
        shopType="menu"
        username="being"
        email="owner@example.com"
        accountType="Multiple Restaurants"
        isPro={false}
        franchise={{
          id: "fr-1",
          name: "Being",
          city: "Mumbai",
          outlets: [
            { outletUserId: "out-1", name: "Being2", outletUsername: "being2" },
            { outletUserId: "out-2", name: "Being Powai", outletUsername: "being_powai" },
          ],
        }}
        onChanged={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe("Dashboard profile replaces hamburger (Mukesh, 2026-12-13)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateFranchise.mockResolvedValue({ ok: true as const });
    profileUpdate.mockResolvedValue({ error: null });
    storageUpload.mockResolvedValue({ error: null });
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://example.com/logo.jpg" } });
  });

  it("top-right is a profile button with brand initial, no hamburger/account menu", () => {
    renderProfile();
    const profile = screen.getByRole("button", { name: "Profile" });
    expect(profile).toHaveTextContent("B");
    expect(profile.className).toMatch(/h-11 w-11/);
    expect(screen.queryByRole("button", { name: /account menu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /open menu/i })).not.toBeInTheDocument();
  });

  it("tapping profile opens brand, city, account and add/remove outlet actions", async () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Being");
    expect(dialog).toHaveTextContent("Mumbai");
    expect(dialog).toHaveTextContent("Multiple Restaurants");
    expect(dialog).toHaveTextContent("owner@example.com");
    expect(screen.getByRole("link", { name: /add a new outlet/i })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /remove/i })).toHaveLength(2);
    // Duplicate nav list removed (Mukesh, 2026-12-14): QR, Plan,
    // Partner, Settings, Help and Log out live only in More.
    expect(screen.queryByRole("link", { name: /qr code/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /plan & billing/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /partner/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /settings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /help \/ support/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /log out/i })).not.toBeInTheDocument();
    // Identity stays in Profile.
    expect(screen.getByLabelText(/show tag on my menu/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/show category tabs on my menu/i)).toBeInTheDocument();
  });

  it("remove outlet asks to confirm, then deletes that outlet", async () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getAllByRole("button", { name: /remove/i })[0]);
    expect(screen.getByText(/delete being2 from being/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /yes, delete outlet/i }));
    await waitFor(() =>
      expect(removeFranchiseOutlet).toHaveBeenCalledWith({
        data: { franchiseId: "fr-1", outletUserId: "out-1" },
      }),
    );
  });
  it("profile edits logo name tag and Show tag, saves all", async () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await screen.findByRole("dialog");
    expect(screen.getByLabelText("Business name")).toHaveValue("Being");
    expect(screen.getByLabelText("Tag")).toHaveValue("Restaurant");
    fireEvent.change(screen.getByLabelText("Business name"), {
      target: { value: "Being Foods" },
    });
    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "Cafe" } });
    fireEvent.click(screen.getByRole("switch", { name: /show tag/i }));
    fireEvent.click(screen.getByRole("button", { name: /save business profile/i }));
    await waitFor(() =>
      expect(updateFranchise).toHaveBeenCalledWith({
        data: { franchiseId: "fr-1", name: "Being Foods", city: "Mumbai" },
      }),
    );
    await waitFor(() =>
      expect(profileUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          display_name: "Being Foods",
          category: "Cafe",
          socials: { instagram: "being", show_tag: "0", show_category_tabs: "1" },
        }),
      ),
    );
  });

  it("category tabs toggle in Profile saves OFF with business profile", async () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await screen.findByRole("dialog");
    const toggle = screen.getByRole("switch", { name: /show category tabs/i });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("button", { name: /save business profile/i }));
    await waitFor(() =>
      expect(profileUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          socials: expect.objectContaining({
            instagram: "being",
            show_category_tabs: "0",
          }),
        }),
      ),
    );
  });

  it("mascot toggle is hidden in Profile (mascot parked, Mukesh 2026-12-13)", async () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("switch", { name: /show mascot/i })).toBeNull();
    expect(screen.getByText(/Same profile for Shop, Single and Multiple/)).toBeTruthy();
  });

  it("failed save rolls fields back, no false saved state", async () => {
    profileUpdate.mockResolvedValue({ error: { message: "Save failed" } });
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Business name"), {
      target: { value: "Changed Name" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save business profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
    expect(screen.getByLabelText("Business name")).toHaveValue("Being");
  });

  it("same logo photo can be picked again after Remove logo (input value cleared)", async () => {
    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await screen.findByRole("dialog");
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input).not.toBeNull();
    const file = new File(["logo"], "logo.jpg", { type: "image/jpeg" });
    // jsdom does not set a file input's value on change like a browser
    // does ("C:\\fakepath\\logo.jpg"), so track it manually: the
    // handler must clear it, or a real browser will not fire change
    // when the same photo is picked again.
    let inputValue = "C:\\fakepath\\logo.jpg";
    Object.defineProperty(input, "value", {
      get: () => inputValue,
      set: (v: string) => {
        inputValue = v;
      },
      configurable: true,
    });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByRole("button", { name: /remove logo/i })).toBeInTheDocument();
    // Cleared, so the browser will fire change again for the same file.
    expect(input.value).toBe("");
    expect(storageUpload).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /remove logo/i }));
    expect(screen.queryByRole("button", { name: /remove logo/i })).not.toBeInTheDocument();
    inputValue = "C:\\fakepath\\logo.jpg";
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByRole("button", { name: /remove logo/i })).toBeInTheDocument();
    expect(storageUpload).toHaveBeenCalledTimes(2);
    expect(input.value).toBe("");
  });
});
