const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const server = require('./preview.cjs');
const path = require('node:path');

(async () => {
  const port = Number(process.env.STRATA_TEST_PORT || 4175);
  const origin = 'http://127.0.0.1:' + port;
  await new Promise((resolve,reject)=>server.listen(port,'127.0.0.1',resolve).once('error',reject));
  const browser = await chromium.launch({headless:true, executablePath:process.env.STRATA_CHROMIUM || undefined});
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  const faults = [];
  page.on('pageerror', error=>faults.push(error.message));
  try {
    for(const width of [1440, 375]) {
      await page.setViewportSize({width,height:width===375?812:1000});
      const response = await page.goto(origin+'/');
      assert.equal(response.status(),200,await response.text().then(t=>t.slice(0,180)));
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator('h1').textContent(),'Aeris 01™');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.screenshot({path:path.join(__dirname,width===375?'mobile.png':'desktop.png'),fullPage:true,animations:'disabled'});
      await page.getByRole('button',{name:'Next slide'}).click();
      assert.equal(await page.locator('.counter b').textContent(),'02');
      await page.evaluate(() => {
        const deck = document.querySelector('launch-deck');
        const scene = deck.querySelector('.hero-stage');
        const travel = deck.offsetHeight - scene.offsetHeight;
        scrollTo({top: deck.offsetTop - parseFloat(getComputedStyle(scene).top) + travel * .24,behavior:'instant'});
      });
      await page.waitForFunction(() => {
        const slides = [...document.querySelectorAll('launch-deck .slide')];
        return parseFloat(slides[0].style.getPropertyValue('--shift')) < -5 &&
               parseFloat(slides[0].style.getPropertyValue('--softness')) > 1 &&
               parseFloat(slides[1].style.getPropertyValue('--shift')) > 5;
      });
      await page.locator('.card-info button').first().click();
      await page.locator('#Quick[open]').waitFor();
      assert.match(await page.locator('#Quick').textContent(),/Sample colorway/);
      await page.keyboard.press('Escape');
      await page.locator('#Quick').waitFor({state:'hidden'});
    }
    const response = await page.goto(origin+'/products/aeris-01');
    assert.equal(response.status(),200);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
    await page.getByRole('button',{name:'Next product image'}).click();
    assert.equal(await page.locator('[data-media-count]').textContent(),'2 / 4');
    await page.getByRole('button',{name:'Previous product image'}).click();
    await page.locator('[data-zoom]:visible').click();
    await page.locator('#Zoom[open] img').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#Zoom').waitFor({state:'hidden'});
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await page.screenshot({path:path.join(__dirname,'product-mobile.png'),fullPage:true,animations:'disabled'});
    await page.setViewportSize({width:1440,height:1000});
    await page.screenshot({path:path.join(__dirname,'product-desktop.png'),fullPage:true,animations:'disabled'});
    await page.getByRole('button',{name:'Carbon',exact:true}).click();
    await page.getByRole('button',{name:'9',exact:true}).click();
    await page.locator('[data-low]:visible').waitFor();
    assert.match(page.url(),/variant=114/);
    await page.getByRole('button',{name:'Add to bag'}).click();
    await page.locator('#Cart[open] .bag-item').waitFor();
    assert.equal(await page.locator('[data-count]').textContent(),'1');
    await page.locator('#Cart').getByRole('link',{name:'Remove'}).click();
    await page.locator('#Cart').getByText('Your bag is empty').waitFor();
    assert.equal(await page.locator('[data-count]').textContent(),'0');
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Add Strata Crew Socks'}).click();
    await page.locator('#Cart[open] .bag-item').getByText('Strata Crew Socks').waitFor();
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(origin+'/');
    assert.equal(await page.locator('launch-deck[data-scrub]').count(),0);
    assert.notEqual(await page.locator('.tech-visual').evaluate(el=>getComputedStyle(el).position),'sticky');
    assert.deepEqual(faults,[]);
    console.log('Passed desktop and mobile layouts, scroll direction and blur, manual slide controls, gallery and zoom, variant and inventory updates, accessory quick add, cart updates, and reduced motion.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error=>{
  console.error(error);
  server.close();
  process.exitCode=1;
});
