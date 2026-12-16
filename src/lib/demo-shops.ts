import type { PublicData } from "@/components/PublicProfile";

/* ---------- Demo shops: fixed example content rendered by the real
   storefront component, using the site's own example photos. No
   database reads or writes, no tracking, no WhatsApp number — the
   order actions route to signup instead. Thread Studio and Glow Lab
   Thread Studio and Glow Lab use generated logo files in /examples. ---------- */

function product(
  id: string,
  title: string,
  price: string,
  description: string,
  image: string,
  category: string | null = null,
  opts?: { option_label: string; options: string[]; option_prices?: string[] },
): PublicData["links"][number] {
  return {
    id,
    title,
    url: "#",
    kind: "product",
    price,
    description,
    image_urls: [image],
    category,
    ...(opts ? { option_label: opts.option_label, options: opts.options, ...(opts.option_prices ? { option_prices: opts.option_prices } : {}) } : {}),
  };
}

const SPICE = { option_label: "Spice level", options: ["Mild", "Medium", "Hot"] };
const PORTION = { option_label: "Portion", options: ["Half", "Full"] };

export const DEMO_PRIYA: PublicData = {
  display_name: "Cake Factory",
  username: "demo",
  bio: "Homemade cakes and tiffins in Pune. Order by 10am for lunch.",
  avatar_url: "/examples/priya-logo-800.webp",
  socials: {},
  whatsapp: null,
  upi_id: null,
  links: [
    product(
      "demo-0",
      "Chocolate cake",
      "₹499",
      "Rich Belgian chocolate, baked fresh to order.",
      "/examples/chocolate-cake-800.webp",
      "Cakes",
    ),
    product(
      "demo-1",
      "Sourdough loaf",
      "₹199",
      "Slow-fermented, crusty and fresh every morning.",
      "/examples/sourdough-loaf-800.webp",
      "Breads",
    ),
    product(
      "demo-2",
      "Chocolate cake (1 kg)",
      "₹899",
      "The same Belgian chocolate cake, baked as a 1 kg celebration cake.",
      "/examples/priya-cake-1kg-800.webp",
      "Cakes",
    ),
    product(
      "demo-3",
      "Sourdough loaf (pack of 2)",
      "₹349",
      "Two slow-fermented loaves, baked fresh every morning.",
      "/examples/priya-sourdough-two-800.webp",
      "Breads",
    ),
  ],
};

export const DEMO_THREAD_STUDIO: PublicData = {
  display_name: "Thread Studio",
  username: "threadstudio",
  bio: "Handmade totes, gifts & everyday fashion",
  avatar_url: "/examples/thread-studio-logo-800.webp",
  socials: {},
  whatsapp: null,
  upi_id: null,
  links: [
    product(
      "thread-0",
      "Handmade ceramic mug",
      "₹299",
      "Speckled ceramic mug, handmade in small batches.",
      "/examples/ceramic-mug-800.webp",
      "Home",
    ),
    product(
      "thread-1",
      "Canvas sling bag",
      "₹499",
      "Compact canvas sling bag with an adjustable strap.",
      "/examples/thread-sling-bag-800.webp",
      "Bags",
    ),
    product(
      "thread-2",
      "Canvas tote bag, large",
      "₹449",
      "A larger everyday tote in sage green, with an inner pocket.",
      "/examples/thread-tote-large-800.webp",
      "Bags",
    ),
    product(
      "thread-3",
      "Cotton scarf",
      "₹299",
      "Soft cotton scarf, hand-block printed.",
      "/examples/thread-scarf-800.webp",
      "Accessories",
    ),
  ],
};

export const DEMO_GLOW_LAB: PublicData = {
  display_name: "Glow Lab",
  username: "glowlab",
  bio: "Clean skincare & self-care essentials",
  avatar_url: "/examples/glow-lab-logo-800.webp",
  socials: {},
  whatsapp: null,
  upi_id: null,
  links: [
    product(
      "glow-0",
      "Soy candle",
      "₹299",
      "Lavender and vanilla soy candle, hand-poured.",
      "/examples/handmade-candle-800.webp",
      "Home",
    ),
    product(
      "glow-1",
      "Face serum (50 ml)",
      "₹899",
      "Vitamin C serum for a daily glow, in a larger bottle.",
      "/examples/glow-serum-50ml-800.webp",
      "Skincare",
    ),
    product(
      "glow-2",
      "Whipped body butter",
      "₹399",
      "Whipped shea body butter, lightly scented.",
      "/examples/glow-body-butter-800.webp",
      "Skincare",
    ),
    product(
      "glow-3",
      "Lip balm",
      "₹149",
      "Tinted lip balm with shea butter.",
      "/examples/glow-lip-balm-800.webp",
      "Skincare",
    ),
  ],
};

export const DEMO_SPICE_ROUTE: PublicData = {
  display_name: "Spice Route",
  username: "spiceroute",
  // Menu Card demo: prices on the dishes, saved order without
  // prices or total, no WhatsApp ordering.
  shop_type: "menu",
  bio: "North Indian kitchen in Bandra. Save your order here and show it at the counter.",
  avatar_url: "/examples/spice-route-logo-800.webp",
  socials: {},
  whatsapp: null,
  upi_id: null,
  links: [
    // Starters
    product("spice-0", "Paneer Tikka", "₹249", "Char-grilled cottage cheese, mint chutney on the side.", "/examples/spice-paneer-tikka-800.webp", "Starters", SPICE),
    product("spice-1", "Chicken 65", "₹299", "Fiery South Indian chicken, curry leaves and lemon.", "/examples/spice-chicken-65-800.webp", "Starters", SPICE),
    product("spice-2", "Hara Bhara Kebab", "₹219", "Spinach, peas and potato patties with beetroot mayo.", "/examples/spice-hara-bhara-kebab-800.webp", "Starters"),
    product("spice-3", "Masala Papad", "₹99", "Crisp papad topped with onion, tomato and chaat masala.", "/examples/spice-masala-papad-800.webp", "Starters"),
    // Main Course
    product("spice-4", "Butter Chicken", "₹349", "Tandoor chicken simmered in tomato-butter gravy.", "/examples/spice-butter-chicken-800.webp", "Main Course", SPICE),
    product("spice-5", "Paneer Butter Masala", "₹289", "Paneer in a rich tomato-cashew gravy, finished with cream.", "/examples/spice-paneer-butter-masala-800.webp", "Main Course", SPICE),
    product("spice-6", "Dal Makhani", "₹279", "Black lentils slow-cooked overnight with butter.", "/examples/spice-dal-makhani-800.webp", "Main Course"),
    product("spice-7", "Mutton Rogan Josh", "₹429", "Slow-braised mutton in Kashmiri chilli gravy.", "/examples/spice-mutton-rogan-josh-800.webp", "Main Course", SPICE),
    // Breads & Rice
    product("spice-8", "Butter Naan", "₹59", "Tandoor-baked naan brushed with butter.", "/examples/spice-butter-naan-800.webp", "Breads & Rice"),
    product("spice-9", "Garlic Naan", "₹79", "Naan topped with garlic and coriander.", "/examples/spice-garlic-naan-800.webp", "Breads & Rice"),
    product("spice-10", "Chicken Biryani", "₹299", "Layered basmati with chicken, served with raita.", "/examples/spice-chicken-biryani-800.webp", "Breads & Rice", { ...PORTION, option_prices: ["₹199", "₹299"] }),
    product("spice-11", "Veg Biryani", "₹229", "Seasonal vegetables layered with basmati, served with raita.", "/examples/spice-veg-biryani-800.webp", "Breads & Rice", { ...PORTION, option_prices: ["₹149", "₹229"] }),
    // Desserts
    product("spice-12", "Gulab Jamun", "₹129", "Warm khoya dumplings in rose syrup.", "/examples/spice-gulab-jamun-800.webp", "Desserts", { option_label: "Pieces", options: ["2 pieces", "4 pieces"], option_prices: ["₹129", "₹229"] }),
    product("spice-13", "Malai Kulfi", "₹119", "Dense traditional kulfi with pistachio.", "/examples/spice-kulfi-800.webp", "Desserts"),
    product("spice-14", "Rasmalai", "₹149", "Soft chenna discs in chilled saffron milk.", "/examples/spice-rasmalai-800.webp", "Desserts"),
    product("spice-15", "Brownie with Ice Cream", "₹179", "Warm chocolate brownie with vanilla ice cream.", "/examples/spice-brownie-ice-cream-800.webp", "Desserts"),
    // Drinks
    product("spice-16", "Masala Chaas", "₹79", "Spiced buttermilk with curry leaf tempering.", "/examples/spice-masala-chaas-800.webp", "Drinks"),
    product("spice-17", "Sweet Lassi", "₹99", "Thick Punjabi lassi with a malai top.", "/examples/spice-sweet-lassi-800.webp", "Drinks"),
    product("spice-18", "Cold Coffee", "₹149", "Blended cold coffee with vanilla ice cream.", "/examples/spice-cold-coffee-800.webp", "Drinks"),
    product("spice-19", "Fresh Lime Soda", "₹89", "Sweet, salted or mixed — made to order.", "/examples/spice-fresh-lime-soda-800.webp", "Drinks"),
  ],
};
