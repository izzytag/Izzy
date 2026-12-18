export type MustVisitPlace={name:string;area:string;cuisine:string;why:string};
export type MustVisitCity={slug:string;name:string;intro:string;places:MustVisitPlace[]};
/** Editorial shortlist of well-known, long-running places. No rankings, prices or ratings are claimed; order is not a rank. */
export const MUST_VISIT_CITIES: MustVisitCity[]=[
{slug:"bhopal",name:"Bhopal",intro:"Lakes, Nawabi flavours and old-city institutions — Bhopal rewards anyone who eats slowly.",places:[
{name:"Under the Mango Tree",area:"Shamla Hills",cuisine:"North Indian & grills",why:"Heritage open-air dining at Jehan Numa Palace; go for the setting as much as the food."},
{name:"Manohar Dairy & Restaurant",area:"Hamidia Road",cuisine:"Sweets, snacks & North Indian",why:"A Bhopal institution for chole bhature, thalis, lassi and fresh sweets."},
{name:"Lazeez Hakeem",area:"Hamidia Road",cuisine:"Mughlai & biryani",why:"Old-city Mughlai cooking that locals still queue for."},
{name:"Wind & Waves",area:"Upper Lake",cuisine:"Multicuisine café",why:"Lakeside tables made for sunset chai and an unhurried evening."},
{name:"Indian Coffee House",area:"Hamidia Road",cuisine:"Coffee & comfort food",why:"Old-school filter coffee, cutlets and dosas with decades of nostalgia."},
{name:"Bake-n-Shake",area:"MP Nagar",cuisine:"Bakery & café",why:"Shakes, pasta and pastries for a lighter café break."},
]},
{slug:"mumbai",name:"Mumbai",intro:"Irani cafés, seafood institutions and modern tasting menus in one restless city.",places:[
{name:"Britannia & Co.",area:"Ballard Estate",cuisine:"Parsi / Irani café",why:"Berry pulao and salli boti in a dining room that feels frozen in time."},
{name:"Leopold Café",area:"Colaba",cuisine:"Café & multicuisine",why:"A Colaba landmark since 1871 for travellers and regulars alike."},
{name:"Trishna",area:"Kala Ghoda",cuisine:"Seafood",why:"Butter-pepper-garlic crab and Koliwada prawns made it a fixture."},
{name:"Masque",area:"Mahalaxmi",cuisine:"Modern Indian tasting menu",why:"Seasonal Indian ingredients, reimagined course by course."},
{name:"The Table",area:"Colaba",cuisine:"Modern global",why:"Ingredient-driven cooking in one of Mumbai's defining dining rooms."},
{name:"The Bombay Canteen",area:"Lower Parel",cuisine:"Modern Indian",why:"Regional Indian flavours with a playful, café-like energy."},
]},
{slug:"indore",name:"Indore",intro:"India's street-food capital also does café culture very well.",places:[
{name:"Mocha",area:"Race Course Road",cuisine:"Café & restaurant",why:"Coffee, all-day plates and a lively hangout mood."},
{name:"Indian Coffee House",area:"Regal Circle",cuisine:"Coffee & South Indian",why:"Masala dosa and strong coffee, the classic Indore way."},
{name:"Tinku's",area:"City Centre",cuisine:"Café",why:"Cold coffee, loaded sandwiches and calm corners."},
{name:"11:11 Coffee",area:"MG Road",cuisine:"Specialty coffee",why:"Pour-overs, matcha and croissants for slow mornings."},
{name:"Jain Cafe",area:"MG Road",cuisine:"Indori snacks",why:"Sev paratha and masala sandwich, proudly local."},
{name:"Lotus Hut Cafe",area:"South Tukoganj",cuisine:"Drive-in café",why:"Cold coffee and baked samosa, served to your car or table."},
]},
{slug:"delhi",name:"Delhi",intro:"Tandoor legends, Old Delhi institutions and modern Indian fine dining.",places:[
{name:"Indian Accent",area:"The Lodhi",cuisine:"Modern Indian",why:"The restaurant that changed how India plates its own flavours."},
{name:"Bukhara",area:"ITC Maurya",cuisine:"North-West Frontier",why:"Dal Bukhara and tandoori classics, unchanged for decades."},
{name:"Karim's",area:"Old Delhi",cuisine:"Mughlai",why:"A 1913 institution near Jama Masjid for kebabs and curries."},
{name:"Kuremal Mohan Lal Kulfi Wale",area:"Old Delhi",cuisine:"Kulfi",why:"Stuffed-fruit kulfi from a shop older than Independence."},
{name:"Dum Pukht",area:"ITC Maurya",cuisine:"Awadhi",why:"Slow, sealed-pot cooking in a regal setting."},
{name:"Varq",area:"Taj Mahal Hotel",cuisine:"Regional Indian",why:"Refined regional plates with polished presentation."},
]},
{slug:"bengaluru",name:"Bengaluru",intro:"Dosa institutions, coastal kitchens and café classics.",places:[
{name:"Vidyarthi Bhavan",area:"Gandhi Bazaar",cuisine:"South Indian",why:"Crisp masala dosa in a hall running since 1943."},
{name:"MTR",area:"Lalbagh Road",cuisine:"South Indian",why:"Mavalli Tiffin Room: rava idli and filter coffee heritage."},
{name:"CTR",area:"Malleshwaram",cuisine:"South Indian",why:"Benne masala dosa worth the queue."},
{name:"Karavalli",area:"Residency Road",cuisine:"Coastal Indian",why:"Karnataka, Kerala and Mangalorean coastal cooking."},
{name:"Koshy's",area:"St. Mark's Road",cuisine:"Café & continental",why:"Bengaluru's beloved old café for coffee and conversation."},
{name:"Nagarjuna",area:"Residency Road",cuisine:"Andhra",why:"Fiery Andhra meals served on banana leaf."},
]},
{slug:"pune",name:"Pune",intro:"FC Road cafés, bakeries and Maharashtrian thali houses.",places:[
{name:"Vaishali",area:"FC Road",cuisine:"South Indian café",why:"Pune's student-and-family institution for dosa and coffee."},
{name:"Malaka Spice",area:"Koregaon Park",cuisine:"Pan-Asian",why:"Seasonal Asian cooking in a leafy courtyard."},
{name:"Durvankur",area:"Tilak Road",cuisine:"Maharashtrian thali",why:"A dependable, generous Maharashtrian thali."},
{name:"German Bakery",area:"Koregaon Park",cuisine:"Bakery & café",why:"Bakes and breakfasts in Pune's café quarter."},
{name:"Kayani Bakery",area:"East Street",cuisine:"Bakery",why:"Shrewsbury biscuits and old-world bakery charm."},
{name:"Shabree",area:"FC Road",cuisine:"Maharashtrian",why:"Home-style Maharashtrian plates near the colleges."},
]},
{slug:"hyderabad",name:"Hyderabad",intro:"Biryani first, then kebabs, haleem and Irani chai.",places:[
{name:"Paradise",area:"Secunderabad",cuisine:"Hyderabadi biryani",why:"The name most visitors associate with Hyderabadi dum biryani."},
{name:"Bawarchi",area:"RTC X Roads",cuisine:"Biryani & kebabs",why:"A no-frills biryani benchmark locals defend fiercely."},
{name:"Shah Ghouse Cafe",area:"Tolichowki",cuisine:"Biryani & haleem",why:"Late-night biryani and haleem done the old way."},
{name:"Jewel of Nizam",area:"Masab Tank",cuisine:"Hyderabadi fine dining",why:"Royal Hyderabadi cooking with a lake view."},
{name:"Karachi Bakery",area:"Mozamjahi Market",cuisine:"Bakery",why:"Fruit biscuits that travel home in every suitcase."},
{name:"Dum Pukht Begum's",area:"ITC Kakatiya",cuisine:"Hyderabadi",why:"Slow-cooked Hyderabadi classics in a formal room."},
]},
{slug:"chennai",name:"Chennai",intro:"Tiffin, filter coffee and Chettinad heat.",places:[
{name:"Murugan Idli Shop",area:"T. Nagar",cuisine:"South Indian tiffin",why:"Soft idlis and chutneys, done fast and right."},
{name:"Hotel Saravana Bhavan",area:"Multiple areas",cuisine:"South Indian vegetarian",why:"The vegetarian tiffin chain Chennai exported to the world."},
{name:"Dakshin",area:"ITC Grand Chola",cuisine:"South Indian fine dining",why:"Regional South Indian cooking, presented formally."},
{name:"Amethyst",area:"Royapettah",cuisine:"Café",why:"Garden café calm in the middle of the city."},
{name:"Royal Vega",area:"ITC Grand Chola",cuisine:"Vegetarian fine dining",why:"Vegetarian tasting menus with royal-Indian roots."},
{name:"Annalakshmi",area:"Egmore",cuisine:"Vegetarian Indian",why:"Home-style vegetarian cooking served with grace."},
]},
{slug:"kolkata",name:"Kolkata",intro:"Park Street icons, Bengali thalis and kathi rolls.",places:[
{name:"6 Ballygunge Place",area:"Ballygunge",cuisine:"Bengali",why:"Traditional Bengali thali in a heritage house."},
{name:"Peter Cat",area:"Park Street",cuisine:"Continental & kebabs",why:"Chelo kebab on Park Street, as generations know it."},
{name:"Nizam's",area:"New Market",cuisine:"Kathi rolls & Mughlai",why:"The original kathi roll address."},
{name:"Oh! Calcutta",area:"Elgin Road",cuisine:"Bengali",why:"Bengali classics in an elegant dining room."},
{name:"Arsalan",area:"Park Circus",cuisine:"Biryani & Mughlai",why:"Kolkata biryani with its beloved potato."},
{name:"Flurys",area:"Park Street",cuisine:"Tea room & bakery",why:"Breakfast and cakes at Kolkata's pink tea room."},
]},
{slug:"jaipur",name:"Jaipur",intro:"Palace dining, thalis and old-city sweets.",places:[
{name:"1135 AD",area:"Amber Fort",cuisine:"Rajasthani fine dining",why:"Dinner inside Amber Fort's palace walls."},
{name:"Chokhi Dhani",area:"Tonk Road",cuisine:"Rajasthani village dining",why:"Thali, folk performances and a village fair in one evening."},
{name:"Caffé Palladio",area:"Narain Niwas Palace",cuisine:"Italian & café",why:"Blue-and-white palace café made for slow afternoons."},
{name:"Niros",area:"C-Scheme",cuisine:"North Indian & continental",why:"A Jaipur family-dining institution."},
{name:"Suvarna Mahal",area:"Rambagh Palace",cuisine:"Royal Rajasthani",why:"Palace dining in the former Maharaja's residence."},
{name:"Laxmi Misthan Bhandar",area:"Johari Bazaar",cuisine:"Sweets & snacks",why:"Pyaaz kachori and sweets in the old city."},
]},
];
export const mustVisitCity=(slug:string)=>MUST_VISIT_CITIES.find(c=>c.slug===slug);
export const MUST_VISIT_PATHS=['/must-visit-restaurants-2027',...MUST_VISIT_CITIES.map(c=>`/must-visit-restaurants-2027/${c.slug}`)];
