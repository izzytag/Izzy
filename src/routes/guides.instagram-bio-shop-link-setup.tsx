import { createFileRoute } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated, GuideTable } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/instagram-bio-shop-link-setup")({
  head: () => ({
    ...seoHead({
      title: "Link in Bio: Instagram Shop Link Setup | izzy",
      description: "Set up your link in bio: create a shop page, add products and prices, connect WhatsApp, and put the link in your Instagram bio. Then test it.",
      path: "/guides/instagram-bio-shop-link-setup",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "Link in bio: how to set up a shop link for your Instagram bio",
      ogDescription: "Create the shop page, put the link in your bio, and check it works — step by step.",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "Link in bio: how to set up a shop link for your Instagram bio",
          description: "Set up your link in bio: create a shop page, add products and prices, connect WhatsApp, and put the link in your Instagram bio. Then test it.",
          path: "/guides/instagram-bio-shop-link-setup",
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "Link in bio: how to set up a shop link for your Instagram bio", path: "/guides/instagram-bio-shop-link-setup" },
        ]),
      },
    ],
  }),
  component: InstagramBioShopLinkSetup,
});

function InstagramBioShopLinkSetup() {
  return (
    <GuideArticle
      title="Link in bio: how to set up a shop link for your Instagram bio"
      intro="Your Instagram bio holds one link — your link in bio. This guide walks through setting it up properly: creating the shop page behind it, putting the link in your bio, and making sure it works before you tell anyone about it. The whole setup takes a few minutes, and you can change every part of it later."
    >
      <GuideH2>Why “DM to order” loses people</GuideH2>
      <GuideP>
        A follower who has to DM you just to learn a price is a follower who often doesn&apos;t. Every extra step
        between “that looks nice” and an actual enquiry loses people: they have to wait for a reply, you have to
        spot the message among dozens, and half the conversation is just discovering what you sell and what it
        costs. A generic link-in-bio page does not fix this either — it sends visitors to more links. A shop page
        is different: it <em>is</em> the destination. Your products with photos and prices, your business name
        and story, and on every product a button that opens a WhatsApp chat with an enquiry about that item already
        written. The follower&apos;s journey is: tap the bio link, see something they like, tap one button, talk
        to you.
      </GuideP>

      <GuideH2>Button page or shop link?</GuideH2>
      <GuideP>
        Most link-in-bio tools give you a page of buttons — one for your website, one for your WhatsApp, one for
        your latest post. That helps when you have many places to send people. But if you sell products, a shop
        link does the selling itself:
      </GuideP>
      <GuideTable
        head={["", "Button page", "Shop link (izzy)"]}
        rows={[
          ["What the visitor sees", "A list of buttons to other places", "Your products with photos and prices"],
          ["Prices visible", "No — the visitor still has to ask", "Yes — on every product card"],
          ["How ordering works", "Another tap, then a DM from scratch", "Order button opens WhatsApp with the product already in the message"],
          ["What you maintain", "A list of links", "Your products — prices and photos stay current in one place"],
        ]}
      />
      <GuideP>
        When a real order comes in, the customer pays you directly — UPI, cash or bank transfer, whatever you both
        agree on WhatsApp. izzy takes no commission on your orders.
      </GuideP>

      <GuideH2>Step 1 — Create your shop page</GuideH2>
      <GuideP>
        Sign up and follow the short setup: your business name, what you sell, and a line or two about your
        business. Then choose your shop name — this becomes your link, in the form izzytag.shop/yourname. Pick
        something short that matches your Instagram handle if you can, so customers recognise it. Add your logo or
        a photo of your shop if you have one; if not, your business name is enough to start.
      </GuideP>

      <GuideH2>Step 2 — Add products with photos and prices</GuideH2>
      <GuideP>
        Add each product with its best photo and its price, right on the card. A visible price is what makes the
        link worth tapping: followers who can see prices do not need to ask, and the ones who message you are
        genuinely interested. Put your best sellers first — you can drag products into any order — and lead with
        the item your followers already ask about most. New products start as drafts, so you can prepare a whole
        batch and switch them on when the page is ready.
      </GuideP>

      <GuideH2>Step 3 — Connect your WhatsApp number</GuideH2>
      <GuideP>
        Enter the WhatsApp number your customers should reach you on. This matters more than any other field:
        every product&apos;s order button opens a chat with this exact number. Double-check it — one wrong digit
        sends your enquiries to a stranger. If your number changes later, update it in your shop settings and
        future enquiries will go to the new number.
      </GuideP>

      <GuideH2>Step 4 — Put the link in your bio</GuideH2>
      <GuideP>Open Instagram, go to your profile, and follow these steps:</GuideP>
      <GuideList ordered>
        <li>Tap <strong>Edit profile</strong>.</li>
        <li>Tap <strong>Links</strong>, then <strong>Add external link</strong>.</li>
        <li>Paste your full shop link (izzytag.shop/yourname) into the URL field.</li>
        <li>Give it a short title, such as “Shop” or “Order on WhatsApp”, so visitors know what they will find.</li>
        <li>Save, then go back to your profile and tap the link yourself to confirm it opens your shop.</li>
      </GuideList>
      <GuideP>
        Check the page the way a stranger would: does it show your products, your prices, and a working order
        button? If anything looks wrong, fix it on your shop page — the bio link itself never needs to change.
      </GuideP>

      <GuideH2>Step 5 — Write a bio line that points to it</GuideH2>
      <GuideP>
        Your bio should tell visitors what they will find when they tap. Adapt one of these to your business:
      </GuideP>
      <GuideList>
        <li>“Homemade cakes in Pune. Order on WhatsApp — link below.”</li>
        <li>“Handmade totes and gifts. Shop the collection — link below.”</li>
        <li>“Natural skincare, small batches. Prices and ordering in the link.”</li>
        <li>“Kurtis and suits. Full catalogue in the link below.”</li>
      </GuideList>

      <GuideH2>Step 6 — Place a test order</GuideH2>
      <GuideP>
        Before you announce the link, run one full test order yourself — or ask a friend to. Open your shop from
        the bio link, tap <strong>Order</strong> on a product, and confirm WhatsApp opens a chat with your number
        and a message naming that product and its price. Send it, reply to it, and walk through the whole flow:
        confirm the total, agree how payment works (UPI, cash or bank transfer — paid directly to you), and check
        the enquiry lands where you will actually see it. Two minutes of testing now saves a lost order later.
      </GuideP>

      <GuideH2>Use Stories and Highlights too</GuideH2>
      <GuideList>
        <li><strong>Link stickers:</strong> show a product in a Story, add the link sticker pointing at your shop, and viewers can tap straight through.</li>
        <li><strong>Highlights:</strong> save those Stories to a Highlight named “Shop” so the link keeps working after the Story expires.</li>
        <li><strong>Captions:</strong> “Full price list in the link in bio” tells followers exactly where to go, instead of hoping they guess.</li>
        <li><strong>Reels:</strong> a reel that shows the product and its price sends ready-to-buy viewers straight to the same-priced product on your page.</li>
      </GuideList>

      <GuideH2>Know what you can measure</GuideH2>
      <GuideP>
        Your izzy Analytics shows shop views, product views and WhatsApp taps, and — when visitors arrive from a
        labelled link like your QR code or a campaign link — where they came from. Be clear-eyed about the boundary:
        a WhatsApp tap means someone started an enquiry; whether they pressed send and whether it became a sale
        happens inside your WhatsApp, where only you can see it. That&apos;s still the number that matters for
        judging whether your bio link is working: more taps, from the same followers, means the page is doing its
        job.
      </GuideP>

      <GuideH2>Keep it working</GuideH2>
      <GuideList>
        <li>Add new products whenever you launch them — the bio link never changes, so old posts, Highlights and shared links keep working.</li>
        <li>Update prices when they change, and switch products off (instead of deleting them) when they are out of stock.</li>
        <li>After any big change, tap the bio link yourself and check the page still looks right.</li>
        <li>Offline counts too: your dashboard includes a QR code for your shop — print it for your counter, stall, or packaging, and walk-in customers can open the same shop page on their phones and order later on WhatsApp.</li>
        <li>Check your dashboard&apos;s Analytics now and then: shop views and WhatsApp taps tell you whether the bio link is doing its job. A tap means someone started an enquiry — whether it became a sale happens in your WhatsApp, where only you can see it.</li>
      </GuideList>

      <GuideRelated
        links={[
          { to: "/guides/sell-on-whatsapp", label: "How to sell on WhatsApp with a shop link" },
          { to: "/guides/free-online-catalogue-india", label: "How to create a free online catalogue for your small business in India" },
        ]}
      />
    </GuideArticle>
  );
}
