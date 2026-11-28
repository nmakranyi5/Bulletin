const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const pg = await b.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 3 });
  await pg.goto('file://' + __dirname + '/poster.html');
  await pg.waitForTimeout(500);
  await pg.pdf({ path: 'bulletin-poster.pdf', width: '8.5in', height: '11in', printBackground: true });
  await pg.screenshot({ path: 'bulletin-poster.png', fullPage: false });
  const overflow = await pg.evaluate(() => document.documentElement.scrollHeight > 1056);
  console.log('overflow?', overflow);
  await b.close();
})();
