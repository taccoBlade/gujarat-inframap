const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

async function captureFoodScreens() {
  const tmpDir = path.join(process.env.TEMP, 'chrome_capture_' + Date.now());
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9230',
    '--user-data-dir=' + tmpDir,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1920,1080'
  ]);

  await new Promise(r => setTimeout(r, 2000));

  const targets = await fetch('http://127.0.0.1:9230/json/list').then(r => r.json());
  const target = targets.find(t => t.type === 'page') || targets[0];
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(res => ws.onopen = res);

  let id = 1;
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const msgId = id++;
    const handler = (evt) => {
      const data = JSON.parse(evt.data);
      if (data.id === msgId) {
        ws.removeEventListener('message', handler);
        if (data.error) reject(data.error);
        else resolve(data.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false
  });

  console.log('Navigating to http://localhost:3000/ ...');
  await send('Page.navigate', { url: 'http://localhost:3000/' });
  await new Promise(r => setTimeout(r, 3500));

  // Switch to Food & After Dark mode
  console.log('Clicking Food & After Dark...');
  await send('Runtime.evaluate', {
    expression: `
      const foodBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Food & After Dark'));
      if (foodBtn) foodBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 3000));

  // 1. Capture Main Food Home View
  console.log('Capturing food_screen_1_main.png...');
  const snap1 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('brag-output/work/food_screen_1_main.png', Buffer.from(snap1.data, 'base64'));

  // 2. Select a venue to open Venue Drawer (e.g. Manek Chowk or SHOTT)
  console.log('Opening venue drawer...');
  await send('Runtime.evaluate', {
    expression: `
      const detailsBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Details'));
      if (detailsBtn) detailsBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 1500));

  console.log('Capturing food_screen_2_drawer.png...');
  const snap2 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('brag-output/work/food_screen_2_drawer.png', Buffer.from(snap2.data, 'base64'));

  // Close drawer
  await send('Runtime.evaluate', {
    expression: `
      const closeBtn = document.querySelector('button[aria-label="Close"]');
      if (closeBtn) closeBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  // 3. Add to food crawl & open food crawl modal
  console.log('Opening Food Crawl modal...');
  await send('Runtime.evaluate', {
    expression: `
      // Click crawl on first 3 venues
      const crawlBtns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent && b.textContent.includes('Crawl'));
      if (crawlBtns[0]) crawlBtns[0].click();
      if (crawlBtns[1]) crawlBtns[1].click();
      if (crawlBtns[2]) crawlBtns[2].click();
      // Click Food Crawl launcher
      const launcher = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Food Crawl'));
      if (launcher) launcher.click();
    `
  });
  await new Promise(r => setTimeout(r, 1500));

  console.log('Capturing food_screen_3_crawl.png...');
  const snap3 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('brag-output/work/food_screen_3_crawl.png', Buffer.from(snap3.data, 'base64'));

  // Close modal and switch to Map Only view
  await send('Runtime.evaluate', {
    expression: `
      const closeM = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Close') || b.querySelector('svg'));
      if (closeM) closeM.click();
      // Switch to Map view
      const mapModeBtn = Array.from(document.querySelectorAll('button')).find(b => b.title === 'Map Only View' || (b.textContent && b.textContent.trim() === 'Map'));
      if (mapModeBtn) mapModeBtn.click();
    `
  });
  await new Promise(r => setTimeout(r, 2500));

  console.log('Capturing food_screen_4_map.png...');
  const snap4 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('brag-output/work/food_screen_4_map.png', Buffer.from(snap4.data, 'base64'));

  console.log('All 4 real UI screenshots captured successfully in brag-output/work/!');
  ws.close();
  chromeProc.kill();
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
}

captureFoodScreens().catch(err => {
  console.error('Capture failed:', err);
  process.exit(1);
});
