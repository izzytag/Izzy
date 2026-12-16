/* ---------- Franchise demo: Sagar Gaire, Bhopal (EXAMPLE ONLY) ----------
   Sagar Gaire is NOT an Izzy customer. This page is a concept preview
   of how a franchise would work on Izzy, using a real Bhopal
   fast-food chain as the example so the numbers feel concrete.

   Verified facts (Justdial / Zomato, checked 2026-12-08): fast-food
   chain in Bhopal, est. 2005, veg fast food, ~₹400 for two,
   self-service counter model, rated 4.0–4.4. Five outlets:
   Shivaji Nagar (7 No Stop, flagship), Platinum Plaza (TT Nagar),
   Idgah Hills, Berasia Road (DIG Bungalow), Ayodhya Bypass
   (Nizamuddin Rd).

   Everything else here is clearly-labelled example data: dish counts
   per outlet and the Veg Biryani price override are illustrative,
   not Sagar Gaire's real numbers. No revenue or customer figures
   are claimed anywhere on this page. ---------- */

export const FRANCHISE_NAME = "Sagar Gaire";
export const FRANCHISE_CITY = "Bhopal";
export const FRANCHISE_EST = 2005;
export const FRANCHISE_PRICE_PER_OUTLET = 99; // ₹/month, Pro — the settled franchise model

export type FranchiseOutlet = {
  id: string;
  name: string;
  area: string;
  landmark: string;
  flagship?: boolean;
  /** Example number — illustrative, not the outlet's real dish count. */
  dishes: number;
  /** Example menu link: every outlet currently points at the shared demo menu. */
  menuPath: string;
};

export const FRANCHISE_OUTLETS: FranchiseOutlet[] = [
  {
    id: "shivaji-nagar",
    name: "Sagar Gaire — Shivaji Nagar",
    area: "Shivaji Nagar",
    landmark: "7 No Stop — flagship outlet",
    flagship: true,
    dishes: 24,
    menuPath: "/demo/spice-route",
  },
  {
    id: "platinum-plaza",
    name: "Sagar Gaire — Platinum Plaza",
    area: "TT Nagar",
    landmark: "Platinum Plaza",
    dishes: 24,
    menuPath: "/demo/spice-route",
  },
  {
    id: "idgah-hills",
    name: "Sagar Gaire — Idgah Hills",
    area: "Idgah Hills",
    landmark: "Idgah Hills",
    dishes: 18,
    menuPath: "/demo/spice-route",
  },
  {
    id: "berasia-road",
    name: "Sagar Gaire — Berasia Road",
    area: "Berasia Road",
    landmark: "Near DIG Bungalow",
    dishes: 18,
    menuPath: "/demo/spice-route",
  },
  {
    id: "ayodhya-bypass",
    name: "Sagar Gaire — Ayodhya Bypass",
    area: "Ayodhya Bypass",
    landmark: "Nizamuddin Road",
    dishes: 22,
    menuPath: "/demo/spice-route",
  },
];

/** One master menu, shared across all outlets. Photos reuse the
    site's existing example images; prices are the shared defaults. */
export type FranchiseDish = {
  id: string;
  name: string;
  price: string;
  description: string;
  image: string;
  category: string;
};

export const FRANCHISE_MASTER_MENU: FranchiseDish[] = [
  {
    id: "sg-0",
    name: "Paneer Tikka",
    price: "₹249",
    description: "Char-grilled cottage cheese, mint chutney on the side.",
    image: "/examples/spice-paneer-tikka-800.webp",
    category: "Starters",
  },
  {
    id: "sg-1",
    name: "Chicken 65",
    price: "₹299",
    description: "Fiery South Indian chicken, curry leaves and lemon.",
    image: "/examples/spice-chicken-65-800.webp",
    category: "Starters",
  },
  {
    id: "sg-2",
    name: "Butter Chicken",
    price: "₹349",
    description: "Tandoor chicken simmered in tomato-butter gravy.",
    image: "/examples/spice-butter-chicken-800.webp",
    category: "Main Course",
  },
  {
    id: "sg-3",
    name: "Veg Biryani",
    price: "₹229",
    description: "Seasonal vegetables layered with basmati, served with raita.",
    image: "/examples/spice-veg-biryani-800.webp",
    category: "Breads & Rice",
  },
  {
    id: "sg-4",
    name: "Butter Naan",
    price: "₹59",
    description: "Tandoor-baked naan brushed with butter.",
    image: "/examples/spice-butter-naan-800.webp",
    category: "Breads & Rice",
  },
  {
    id: "sg-5",
    name: "Gulab Jamun",
    price: "₹129",
    description: "Warm khoya dumplings in rose syrup.",
    image: "/examples/spice-gulab-jamun-800.webp",
    category: "Desserts",
  },
  {
    id: "sg-6",
    name: "Cold Coffee",
    price: "₹149",
    description: "Blended cold coffee with vanilla ice cream.",
    image: "/examples/spice-cold-coffee-800.webp",
    category: "Drinks",
  },
  {
    id: "sg-7",
    name: "Masala Chaas",
    price: "₹79",
    description: "Spiced buttermilk with curry leaf tempering.",
    image: "/examples/spice-masala-chaas-800.webp",
    category: "Drinks",
  },
];

/** Price override example: the same dish can cost different amounts
    per outlet. Clearly labelled as an example, not a real price. */
export const FRANCHISE_PRICE_OVERRIDE = {
  dish: "Veg Biryani",
  defaultPrice: "₹229",
  outletName: "Sagar Gaire — Platinum Plaza",
  outletPrice: "₹238",
} as const;

/** Combined bill — the CONCEPT of the future single bill. Today each
    outlet is a separate ₹99/month Pro account; the combined bill is
    a future build, not a working billing page. */
export function franchiseMonthlyBill(outletCount: number): number {
  return outletCount * FRANCHISE_PRICE_PER_OUTLET;
}
