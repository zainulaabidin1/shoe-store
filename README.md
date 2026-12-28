# Strata for Shopify

Strata is an Online Store 2.0 theme for a one-product launch or a footwear catalog. The included English storefront uses the sample Strata brand and Aeris 01 campaign. Campaign copy and sample imagery are editable in the theme editor.

## Upload and configure

1. In **Shopify Admin → Online Store → Themes → Add theme → Upload zip file**, select `Strata-Shopify.zip`.
2. Open **Customize** on the unpublished theme. Set the wordmark or logo, colors, typography, product image ratio and fit, and motion preference under **Theme settings**.
3. Add your products, options, prices, media, and inventory in Shopify. Publish products to the **Online Store** sales channel. By default, a one-item collection displays a purchase form in Featured footwear. Select a specific product there to feature that product even when you have a larger catalog. Connect each hero slide to its product or a destination URL. Disable the sample grid under **Theme settings → Shopping** when you no longer need it.
4. Select the navigation and footer menus, replace the announcement and example campaign copy, and inventory-check any promotional tags. Use `new-drop` or `selling-fast` for optional badges. Low stock uses actual Shopify-tracked inventory on the selected variant and the threshold set in the editor.
5. Create your store's support pages in **Online Store → Pages** and assign the included templates where applicable. Add the links to your footer. Set the Contact and Size chart pages under **Theme settings → Shopping**. Use an optional `custom.fit_note` single-line product metafield for product-specific sizing guidance.
6. Configure your shipping, payments, taxes, discounts, customer accounts, policies, and Markets in Shopify Admin. Add collection filters such as Size, Color, Price, and Availability using Shopify Search & Discovery. The theme renders the filters Shopify supplies.
7. Preview the unpublished theme and place a test order after configuring your store. Shopify hosts checkout and the modern customer-account screens.

| Storefront area | Included theme templates |
| --- | --- |
| Shopping | Home, product, collection, collection index, search, cart, gift card |
| Content | Page, about, FAQ, contact, shipping and returns, size guide, blog, article |
| Store states | Password and 404 |

Shopify stores catalog items, menus, pages, blog posts, policies, orders, and merchant configuration separately from the theme ZIP. Add your store-specific page copy and approved policies in Shopify Admin. The included newsletter and contact forms connect to Shopify's customer and contact form handling. Saved items are stored on the visitor's current browser.

## Local validation

`shopify theme check --path Strata` checks Liquid, JSON, and theme structure. The optional scripts under `studio/` exercise the same storefront markup, assets, and browser code with a local sample catalog and simulated cart responses. Install the dependencies from `studio/package-lock.json` and use Playwright's bundled Chromium or set `STRATA_CHROMIUM` to an existing Chromium executable. Run `node studio/smoke.cjs` from the workspace.

Original campaign assets and generation prompts are documented in [ARTWORK.md](ARTWORK.md). Inter, Space Grotesk, and Oswald are bundled with their respective OFL license files.

## Campaign motion and product merchandising

- **Launch carousel** supports a scroll-driven sequence when two or more campaigns are present. Add a transparent image to each campaign block to move the shoe independently. Desktop and mobile rectangular artwork can also be assigned. Turn off **Scroll through colorways** to use the arrow-controlled carousel. Visitors who prefer reduced motion get the same controls with stationary artwork.
- **Product add-ons** can display up to four products chosen in the editor. Leave the selection empty to use complementary products from Shopify Search & Discovery. Products with a single variant can be added directly. Multi-variant accessories open Quick shop.
- The product page reads optional Shopify metafields. Use `custom.subtitle` and `custom.detail_heading` as single-line text, `custom.fit_note` as single-line text, `custom.features` as a list of single-line text, `custom.fit_and_care` and `custom.detail_copy` as rich text, and `custom.detail_image` as an image file reference. The theme can also show rating data from compatible reviews apps through the standard `reviews.rating` and `reviews.rating_count` metafields. Use a product app block to display full review content.
