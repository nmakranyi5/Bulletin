const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  for (const [src, name] of [['poster.html', 'bulletin-poster'], ['poster-es.html', 'bulletin-poster-es'], ['poster-v2.html', 'bulletin-poster-v2'], ['poster-v3.html', 'bulletin-poster-v3'], ['poster-v4.html', 'bulletin-poster-v4'], ['poster-v4-es.html', 'bulletin-poster-v4-es']]) {
    const pg = await b.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 3 });
    await pg.goto('file://' + __dirname + '/' + src);
    await pg.waitForTimeout(500);
    await pg.pdf({ path: name + '.pdf', width: '8.5in', height: '11in', printBackground: true });
    await pg.screenshot({ path: name + '.png', fullPage: false });
    const overflow = await pg.evaluate(() => document.documentElement.scrollHeight > 1056);
    console.log(name, 'overflow?', overflow);
  }
  await b.close();
})();
