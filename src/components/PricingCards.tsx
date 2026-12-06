import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { proPriceLine } from "@/lib/billing";
import type { Region } from "@/lib/geo";

const FREE = ["Up to 5 items (products or dishes)", "Your page at izzytag.shop/yourname", "Light & Dark themes", "WhatsApp ordering (Shop) · Saved order (Menu Card)", "UPI button and QR code", "7-day analytics", "\"Made with Izzy\" footer"];
const PRO = ["Unlimited items (products or dishes)", "Your page at izzytag.shop/yourname", "All 8 themes + your own brand colours", "No Izzy branding", "30-day analytics", "Priority support"];

/** Region-aware pricing cards: exactly ONE Pro price per visitor. */
export function PricingCards({ freeCta, proCta, region, headingLevel = "h3" }: { freeCta: ReactNode; proCta: ReactNode; region: Region | "loading"; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border bg-card p-6 sm:p-8">
        <Heading className="text-xl font-extrabold">Free</Heading>
        <p className="mt-2 font-display text-5xl font-black tabular-nums">$0</p>
        <p className="text-base text-muted-foreground">forever</p>
        <ul className="my-6 space-y-3 text-base">{FREE.map((f) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-primary" />{f}</li>)}</ul>
        {freeCta}
      </div>
      <div className="relative rounded-xl border-2 border-primary bg-card p-6 sm:p-8">
        <span className="absolute -top-3 right-5 rounded-full bg-highlight px-3 py-1 font-display text-xs font-bold text-primary">Best value</span>
        <Heading className="text-xl font-extrabold">Pro</Heading>
        <p className="mt-2 font-display text-4xl font-black tabular-nums">{proPriceLine(region)}</p>
        <p className="text-base text-muted-foreground">Cancel anytime</p>
        <ul className="my-6 space-y-3 text-base">{PRO.map((f) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-primary" />{f}</li>)}</ul>
        {proCta}
      </div>
    </div>
  );
}
