import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    ...seoHead({
      title: "Privacy Policy — izzy",
      description: "How izzy collects, uses and protects your data.",
      path: "/privacy",
    }),
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <div className="bg-hero"><SiteHeader /></div>
      <main className="mx-auto max-w-2xl px-5 py-12">
        <h1 className="text-3xl font-extrabold">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: November 2026</p>
        <div className="mt-8 space-y-6 text-[15px] leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-bold text-foreground">What we collect</h2>
            <p className="mt-2">When you sign up we store your email address. When you build your page we store the profile details you enter: name, bio, photo, links, social handles, WhatsApp number and UPI ID. To show you analytics, we also count activity on your public shop: visits to the shop (counted once per visitor session), times a customer opens one of your products, and taps on the WhatsApp order button, along with a simple source label — for example Instagram, a QR code, or direct — when the link a customer used provides one. These counts describe your shop's traffic only; we don't collect your visitors' names, phone numbers or messages.</p>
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
            <h2 className="text-lg font-bold text-foreground">Website analytics</h2>
            <p className="mt-2">We use Google Analytics to understand how visitors use izzytag.shop: which pages are viewed, what type of device is used, approximate location at city level, and where visitors arrived from. Google Analytics uses cookies. Analytics cookies stay off unless you accept them in the banner shown on the site; you can decline and still use everything. We do not send your email address, phone number or WhatsApp number to Google Analytics.</p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-foreground">Your choices</h2>
            <p className="mt-2">You can edit or remove any profile detail at any time from your dashboard. To delete your account and all associated data, contact us via the Contact page.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
