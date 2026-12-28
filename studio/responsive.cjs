const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const dist = path.resolve(__dirname, '../strata-demo/dist');
const origin = 'https://strata-preview.test';
const formats = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.webp':'image/webp', '.woff2':'font/woff2' };

(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.STRATA_CHROMIUM || undefined});
  const page = await browser.newPage({hasTouch:true,deviceScaleFactor:2});
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.route(origin+'/**',async route=>{
    const url = new URL(route.request().url());
    let file = path.join(dist,url.pathname);
    if (!path.extname(file)) file=path.join(file,'index.html');
    try { await route.fulfill({body:await fs.readFile(file),contentType:formats[path.extname(file)] || 'text/plain'}); }
    catch { await route.fulfill({status:404,body:'Preview asset not found'}); }
  });
  try {
    for (const [width,height] of [[320,568],[360,640],[375,812],[390,844],[430,932],[667,375],[768,1024],[820,1180],[1024,768],[1440,1000]]) {
      await page.setViewportSize({width,height});
      for (const route of ['/', '/products/aeris-01/', '/products/crew-socks/', '/search/?q=socks','/pages/contact/','/cart/']) {
        const response = await page.goto(origin+route);
        assert.equal(response.status(),200,route);
        await page.evaluate(()=>document.fonts.ready);
        const actual = await page.evaluate(()=>document.documentElement.scrollWidth);
        assert.equal(actual,width,route+' has horizontal overflow at '+width);
      }
      await page.goto(origin+'/');
      if (width<=749 && width<height) {
        await page.locator('.slide:not([inert]) .shoe-layer img').evaluate(image=>image.decode());
        const fit = await page.evaluate(()=>{
          const slide=document.querySelector('.slide:not([inert])');
          return {
            shoeBottom:slide.querySelector('.shoe-layer').getBoundingClientRect().bottom,
            copyTop:slide.querySelector('.pitch').getBoundingClientRect().top,
            copyBottom:slide.querySelector('.actions').getBoundingClientRect().bottom,
            controlsTop:document.querySelector('.slide-controls').getBoundingClientRect().top
          };
        });
        assert(fit.shoeBottom<=fit.copyTop && fit.copyBottom<=fit.controlsTop,'Hero rows collide at '+width);
      }
      if (width<1024) {
        await page.getByRole('button',{name:'Menu',exact:true}).click();
        await page.locator('#Menu[open]').getByRole('link',{name:'Technology'}).click();
        assert.equal(await page.locator('#Menu[open]').count(),0,'Same-page mobile menu closes');
      }
      if (width>height && height<=520) assert.equal(await page.locator('[data-scrub]').count(),0,'Short landscape uses arrows');
      console.log(width+'×'+height+' responsive layout passed');
    }
    await page.setViewportSize({width:320,height:568});
    await page.goto(origin+'/products/aeris-01/');
    await page.getByRole('link',{name:'Size guide'}).first().click();
    await page.locator('dialog.size-panel[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Add to bag',exact:true}).click();
    await page.locator('#Cart[open] .bag-item').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
    await page.getByRole('button',{name:'Preview checkout'}).click();
    await page.getByText('This sample storefront does not place orders.',{exact:false}).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Add Strata Crew Socks'}).click();
    await page.locator('#Cart[open]').getByText('Strata Crew Socks').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Narrow-phone size guide, shopping bag, preview checkout, and add-ons passed.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
