const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();

  page.on('console', msg => console.log('BROWSER_LOG:', msg.text()));

  await page.goto('http://localhost:8080/');

  // wait a bit
  await new Promise(r => setTimeout(r, 500));

  console.log('Sending keys...');
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('ArrowRight');
    await new Promise(r => setTimeout(r, 300));
    await page.keyboard.press('ArrowLeft');
    await new Promise(r => setTimeout(r, 300));
    await page.keyboard.press('ArrowDown');
    await new Promise(r => setTimeout(r, 300));
    await page.keyboard.press('ArrowUp');
    await new Promise(r => setTimeout(r, 300));
  }

  await browser.close();
})();
