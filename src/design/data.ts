export type Item = {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  image: string;
  veg?: boolean;
  badge?: string;
  optionLabel?: string;
  options?: { label: string; price?: number }[];
};

export const DISHES: Item[] = [
  { id:"paneer-tikka", name:"Paneer Tikka", price:249, category:"Starters", description:"Char-grilled cottage cheese, mint chutney on the side.", image:"/examples/spice-paneer-tikka.webp", veg:true, badge:"Bestseller", optionLabel:"Spice level", options:[{label:"Mild"},{label:"Medium"},{label:"Hot"}] },
  { id:"chicken-65", name:"Chicken 65", price:299, category:"Starters", description:"Fiery South Indian chicken with curry leaves and lemon.", image:"/examples/spice-chicken-65.webp", veg:false, optionLabel:"Spice level", options:[{label:"Mild"},{label:"Medium"},{label:"Hot"}] },
  { id:"hara-bhara", name:"Hara Bhara Kebab", price:219, category:"Starters", description:"Spinach, peas and potato patties with beetroot mayo.", image:"/examples/spice-hara-bhara-kebab.webp", veg:true },
  { id:"butter-chicken", name:"Butter Chicken", price:349, category:"Main Course", description:"Tandoor chicken simmered in tomato-butter gravy.", image:"/examples/spice-butter-chicken.webp", veg:false, badge:"Chef's special", optionLabel:"Spice level", options:[{label:"Mild"},{label:"Medium"},{label:"Hot"}] },
  { id:"paneer-butter", name:"Paneer Butter Masala", price:289, category:"Main Course", description:"Paneer in a rich tomato-cashew gravy, finished with cream.", image:"/examples/spice-paneer-butter-masala.webp", veg:true, optionLabel:"Spice level", options:[{label:"Mild"},{label:"Medium"},{label:"Hot"}] },
  { id:"dal", name:"Dal Makhani", price:279, category:"Main Course", description:"Black lentils slow-cooked overnight with butter.", image:"/examples/spice-dal-makhani.webp", veg:true },
  { id:"biryani", name:"Chicken Biryani", price:199, category:"Breads & Rice", description:"Layered basmati with chicken, served with raita.", image:"/examples/spice-chicken-biryani.webp", veg:false, optionLabel:"Portion", options:[{label:"Half",price:199},{label:"Full",price:299}] },
  { id:"naan", name:"Garlic Naan", price:79, category:"Breads & Rice", description:"Naan topped with garlic and coriander.", image:"/examples/spice-garlic-naan.webp", veg:true },
  { id:"jamun", name:"Gulab Jamun", price:129, category:"Desserts", description:"Warm khoya dumplings in rose syrup.", image:"/examples/spice-gulab-jamun.webp", veg:true, optionLabel:"Pieces", options:[{label:"2 pieces",price:129},{label:"4 pieces",price:229}] },
  { id:"kulfi", name:"Malai Kulfi", price:119, category:"Desserts", description:"Dense traditional kulfi with pistachio.", image:"/examples/spice-kulfi.webp", veg:true },
  { id:"chaas", name:"Masala Chaas", price:79, category:"Drinks", description:"Spiced buttermilk with curry-leaf tempering.", image:"/examples/spice-masala-chaas.webp", veg:true },
  { id:"coffee", name:"Cold Coffee", price:149, category:"Drinks", description:"Blended cold coffee with vanilla ice cream.", image:"/examples/spice-cold-coffee.webp", veg:true },
];

export const PRODUCTS: Item[] = [
  { id:"choc-cake", name:"Chocolate cake", price:499, category:"Cakes", description:"Rich Belgian chocolate, baked fresh to order.", image:"/examples/chocolate-cake.webp", badge:"Bestseller", optionLabel:"Size", options:[{label:"500 g",price:499},{label:"1 kg",price:899}] },
  { id:"sourdough", name:"Sourdough loaf", price:199, category:"Breads", description:"Slow-fermented, crusty and fresh every morning.", image:"/examples/sourdough-loaf.webp" },
  { id:"mug", name:"Handmade ceramic mug", price:299, category:"Home", description:"Speckled ceramic mug, handmade in small batches.", image:"/examples/ceramic-mug.webp" },
  { id:"tote", name:"Canvas tote bag", price:449, category:"Bags", description:"A larger everyday tote in sage green, with an inner pocket.", image:"/examples/thread-tote-large.webp" },
  { id:"candle", name:"Soy candle", price:299, category:"Home", description:"Lavender and vanilla soy candle, hand-poured.", image:"/examples/handmade-candle.webp" },
  { id:"serum", name:"Face serum (50 ml)", price:899, category:"Skincare", description:"Vitamin C serum for a daily glow, in a larger bottle.", image:"/examples/glow-serum-50ml.webp" },
];

export type Outlet = { id:string; name:string; area:string; handle:string; dishes:number; views:number; live:boolean; hidden:string[] };
export const OUTLETS: Outlet[] = [
  { id:"bandra", name:"Curry House Co. — Bandra West", area:"Bandra West", handle:"curryhouse-bandra", dishes:12, views:1284, live:true, hidden:[] },
  { id:"andheri", name:"Curry House Co. — Andheri West", area:"Andheri West", handle:"curryhouse-andheri", dishes:11, views:1042, live:true, hidden:["kulfi"] },
  { id:"powai", name:"Curry House Co. — Powai", area:"Powai", handle:"curryhouse-powai", dishes:10, views:764, live:true, hidden:["chicken-65","coffee"] },
  { id:"malad", name:"Curry House Co. — Malad West", area:"Malad West", handle:"curryhouse-malad", dishes:12, views:618, live:true, hidden:[] },
  { id:"thane", name:"Curry House Co. — Thane", area:"Thane", handle:"curryhouse-thane", dishes:9, views:0, live:false, hidden:["hara-bhara","dal","chaas"] },
];

export const FIRST_OUTLET = OUTLETS[0] as Outlet;
export const money = (n:number) => `₹${n.toLocaleString("en-IN")}`;
