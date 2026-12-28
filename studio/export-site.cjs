const fs = require('node:fs');
const path = require('node:path');
const preview = require('./preview.cjs');
const dist = path.resolve(__dirname, '../strata-demo/dist');
const assets = path.resolve(__dirname, '../Strata/assets');

async function build() {
  fs.mkdirSync(path.join(dist,'assets'), {recursive:true});
  for (const name of fs.readdirSync(assets)) {
    if (/\.(webp|woff2|txt|css|js)$/.test(name)) fs.copyFileSync(path.join(assets,name),path.join(dist,'assets',name));
  }
  fs.copyFileSync(path.join(__dirname,'site-demo.js'),path.join(dist,'assets','site-demo.js'));
  for (const [route,name,fixture] of [
    ['', 'index'], ['products/aeris-01','product'], ['products/crew-socks','product','socks'],
    ['cart','cart'], ['search','search'], ['pages/contact','page.contact'], ['pages/size-guide','page.size-guide'],
    ['policies/shipping-policy','page.shipping-returns'], ['policies/refund-policy','page.shipping-returns']
  ]) {
    let html = await preview.renderFixture(name,fixture);
    html=html.replace('<head>','<head><meta name="robots" content="noindex,nofollow"><script src="/assets/site-demo.js" defer></script>')
      .replace('The Aeris 01 collection is here. Shop now','Strata theme demo · Explore Aeris 01')
      .replaceAll('/collections/all?sort_by=created-descending','/#lineup')
      .replaceAll('/collections/all','/#lineup')
      .replace(/<product-recommendations[^>]*><\/product-recommendations>/g,'');
    if (name==='index') html=html.replaceAll('href="#lineup"','href="/products/aeris-01/"');
    if (name==='page.size-guide') html=html.replace('>Contact</h1>','>Size guide</h1>').replace('Send the studio a message about your order, fit, or delivery.','Measure both feet while standing. Compare the longer foot with the size information for your chosen product.');
    if (name==='page.shipping-returns') html=html.replace('>Contact</h1>',route.includes('refund')?'>Returns and exchanges</h1>':'>Delivery information</h1>')
      .replace('Send the studio a message about your order, fit, or delivery.','This sample storefront does not take orders. A Shopify merchant can supply their own policy here.');
    fs.mkdirSync(path.join(dist,route),{recursive:true});
    fs.writeFileSync(path.join(dist,route,'index.html'),html);
  }
  console.log('Exported nine demo pages.');
}
build().catch(error=>{console.error(error);process.exitCode=1});
