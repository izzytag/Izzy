import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { breadcrumbJsonLd, seoHead } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/contact")({
  head: () => ({
    ...seoHead({
      title: "Contact us — izzy",
      description: "Questions about your Izzy menu card or shop, billing, or getting set up? Send us a message and we will reply by email with practical help.",
      path: "/contact",
    }),
    // The page's position in the site (Home → Contact), matching the
    // breadcrumb structured data on pricing, partners and guides.
    scripts: [
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]),
      },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("contact_messages").insert({ email: email.trim(), message: message.trim().slice(0, 2000) });
    setBusy(false);
    if (error) return void toast.error("Couldn't send your message. Please try again.");
    setSent(true);
  }

  return (
    <div className="min-h-screen">
      <div className="bg-hero"><SiteHeader /></div>
      <main className="mx-auto max-w-md px-5 py-12">
        <h1 className="text-3xl font-extrabold">Contact us</h1>
        <p className="mt-2 text-sm text-muted-foreground">Questions about your menu card or shop, feedback, or need help with your page? Send us a message and we'll reply by email.</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          New to Izzy? Start with our{" "}
          <Link to="/guides" className="font-semibold text-primary underline underline-offset-2">
            guides for menus and selling online
          </Link>{" "}
          or check{" "}
          <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
            pricing for Menu Cards and Shops
          </Link>
          . Orders and payments go directly between you and your customers — Izzy does not process order payments.
        </p>
        <div className="mt-6 space-y-2 rounded-3xl border bg-card p-6 shadow-soft">
          <h2 className="text-base font-bold">Reach us directly</h2>
          <p className="flex min-h-[44px] flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            Phone:{" "}
            <a href="tel:+917900106473" className="inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-2">
              +91 79001 06473
            </a>
          </p>
          <p className="flex min-h-[44px] flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            Email:{" "}
            <a href="mailto:izzytag.shop@gmail.com" className="inline-flex min-h-[44px] items-center break-all font-semibold text-primary underline underline-offset-2">
              izzytag.shop@gmail.com
            </a>
          </p>
        </div>
        {sent ? (
          <div className="mt-8 rounded-3xl border bg-card p-6 text-center shadow-soft">
            <h2 className="text-xl font-bold">Message sent</h2>
            <p className="mt-2 text-sm text-muted-foreground">Thank you — we will reply to {email}.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4 rounded-3xl border bg-card p-6 shadow-soft">
            <div className="space-y-1.5">
              <Label htmlFor="c-email">Your email</Label>
              <Input id="c-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" enterKeyHint="next" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-msg">Message</Label>
              <Textarea id="c-msg" required minLength={10} maxLength={2000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} autoCapitalize="sentences" placeholder="How can we help?" />
            </div>
            <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl text-base">Send message</Button>
          </form>
        )}
      </main>
    </div>
  );
}
