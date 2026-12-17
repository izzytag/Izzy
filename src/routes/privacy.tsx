import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { breadcrumbJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    ...seoHead({
      title: "Privacy Policy — izzy",
      description: "How izzy collects, uses, stores and protects account, shop, menu card, order and contact information when you use izzytag.shop.",
      path: "/privacy",
    }),
    // The page's position in the site (Home → Privacy Policy), matching the
    // breadcrumb structured data on pricing, partners, contact and guides.
    scripts: [
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/privacy" },
        ]),
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <div className="bg-hero"><SiteHeader /></div>
      <main className="mx-auto max-w-2xl px-5 py-12">
        <h1 className="text-3xl font-extrabold">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: October 2026</p>
        <div className="mt-8 space-y-6 text-[15px] leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-bold text-foreground">What we collect</h2>
            <p className="mt-2">When you sign up we store your email address. When you build your page we store the profile details you enter: name, bio, photo, links, social handles, WhatsApp number and UPI ID. To show you analytics, we also count activity on your public page: visits to the page (counted once per visitor session), times a customer opens one of your items (products or dishes), and, on a Shop, taps on the WhatsApp order button, along with a simple source label — for example Instagram, a QR code, or direct — when the link a customer used provides one. These counts describe your page's traffic only; we don't collect your visitors' names, phone numbers or messages. We also use PostHog product analytics to understand where owners get stuck (for example sign-up, menu creation, publishing and checkout steps). It records page paths and step names only — never passwords, payment details, phone numbers or message content — and session recording is off.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-foreground">How we use it</h2>
            <p className="mt-2">Your profile details are shown on your public page, which is visible to anyone with the link. Analytics are shown only to you in your dashboard. We never sell your data or use it for advertising.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-foreground">Payments</h2>
            <p className="mt-2">Pro subscriptions are processed by Razorpay. We never see or store your card or UPI credentials.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-foreground">Your choices</h2>
            <p className="mt-2">You can edit or remove any profile detail at any time from your dashboard. To delete your account and all associated data, contact us via the Contact page.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
