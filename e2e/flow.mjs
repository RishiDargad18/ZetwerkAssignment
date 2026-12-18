import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

export async function verifyStore(url, screenshotDir) {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    for (const width of [1440, 390, 320, 768]) {
      const page = await browser.newPage({ viewport: {width, height: 920} });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', response => {
        if (response.status() >= 400) errors.push(response.url() + ' ' + response.status());
      });
      const button = name => page.getByRole('button', {name, exact:true});
      const check = async name => {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width, name + ' viewport overflow');
        assert.deepEqual(errors,[]);
        if (screenshotDir) await page.screenshot({path: screenshotDir + '/' + name + width + '.png', fullPage:true});
      };
      await page.goto(url);
      await page.getByText('Ridge 28L Backpack',{exact:true}).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await check('shop');
      await button('Next slide').click();
      await page.getByText('Into the mist.').waitFor();
      await button('Shop apparel').click();
      assert.equal(await page.locator('.product').count(),2);
      await button('All gear').click();
      await page.getByLabel('Sort by').selectOption('low');
      assert.match(await page.locator('article').first().innerText(),/Pine Trail Cap/);
      await page.getByRole('searchbox').fill('ridge');
      assert.equal(await page.locator('article').count(),1);
      await button('Save Ridge 28L Backpack').click();
      await button('Wishlist').click();
      await page.getByRole('heading',{name:'Wishlist'}).waitFor();
      await page.reload();
      await button('Add Ridge 28L Backpack to cart').click();
      await page.getByText('₹3,648',{exact:true}).waitFor();
      await button('Increase quantity').click();
      await page.getByText('Free',{exact:true}).waitFor();
      await button('Decrease quantity').click();
      await page.getByText('₹3,648',{exact:true}).waitFor();
      await button('Remove Ridge 28L Backpack').click();
      await page.getByText('Your cart is empty').waitFor();
      await button('Browse gear').click();
      await page.locator('footer').getByText('AI Gear Guide').click();
      await button('Rainy trek').click();
      await page.locator('[name="budget"]').fill('5500');
      await button('Find my gear').click();
      await page.locator('#picks .line-item').first().waitFor();
      await check('guide');
      await button('Close').click();
      await page.getByRole('link',{name:'View Drift Shell Jacket'}).click();
      await button('M').click();
      await check('detail');
      await button('Add to cart').click();
      await page.getByText('₹5,148',{exact:true}).waitFor();
      await button('Continue shopping').click();
      await page.getByRole('link',{name:'Shop',exact:true}).last().click();
      await button('Add Ember Insulated Bottle to cart').click();
      await page.getByText('₹6,298',{exact:true}).first().waitFor();
      await check('cart');
      await button('Checkout · ₹6,298').click();
      await page.locator('#checkout').waitFor();
      await page.reload();
      await page.locator('#checkout').waitFor();
      await check('checkout');
      await button('Place order · ₹6,298').click();
      await page.locator('#checkout input:invalid').first().waitFor();
      const address = {name:'Asha Demo',email:'asha@example.com',phone:'9000000000',
        street:'12 Test Street',city:'Pune',state:'Maharashtra',pin:'411001'};
      for (const [name,value] of Object.entries(address)) await page.locator('[name="' + name + '"]').fill(value);
      await button('Place order · ₹6,298').click();
      await page.getByText('Order confirmed').waitFor();
      await check('receipt');
      const receiptUrl = page.url();
      await page.reload();
      await page.getByText('₹6,298',{exact:true}).first().waitFor();
      await page.locator('main a.back').click();
      await page.locator('.history a').click();
      assert.equal(page.url(),receiptUrl);
      await button('Cart, 0 items').click();
      await page.getByText('Your cart is empty').waitFor();
      assert.deepEqual(errors,[]);
      console.log('Passed storefront, guide, checkout and receipt at ' + width + 'px');
      await page.close();
    }
  } finally { await browser.close(); }
}
