const http = require('http');
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.join(__dirname, 'screenshots');

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  console.log("Starting Next.js dev server...");
  const dev = spawn('npm.cmd', ['run', 'dev'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: '3000' },
    stdio: 'ignore',
    shell: true
  });

  // Wait for server ready
  let ready = false;
  for (let i = 0; i < 20; i++) {
    await sleep(1500);
    try {
      const res = execSync('curl -s -o NUL -w "%{http_code}" http://localhost:3000', { timeout: 2000 }).toString();
      if (res.trim() === '200') {
        ready = true;
        break;
      }
    } catch (e) {}
  }
  if (!ready) {
    console.log("Server not ready");
    try { execSync(`taskkill /F /T /PID ${dev.pid}`); } catch (e) {}
    return;
  }
  console.log("Server ready!");

  // Launch Chrome headless with debugging port
  const chrome = spawn(chromePath, [
    '--headless',
    '--disable-gpu',
    '--remote-debugging-port=9222',
    '--window-size=1280,850',
    'about:blank'
  ]);

  await sleep(2000);

  try {
    const list = await httpGet('http://127.0.0.1:9222/json');
    console.log("Chrome targets:", list.length);
    const target = list[0];
    const wsUrl = target.webSocketDebuggerUrl;

    // Use WebSocket from built-in if available, or simple protocol
    // In Node 20+, WebSocket is globally available!
    const WS = globalThis.WebSocket;
    if (WS) {
      const ws = new WS(wsUrl);
      await new Promise(res => ws.onopen = res);

      let id = 1;
      const send = (method, params = {}) => new Promise((resolve) => {
        const msgId = id++;
        const handler = (evt) => {
          const data = JSON.parse(evt.data);
          if (data.id === msgId) {
            ws.removeEventListener('message', handler);
            resolve(data.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });

      await send('Page.enable');
      await send('Runtime.enable');

      // 1. Navigate to http://localhost:3000
      await send('Page.navigate', { url: 'http://localhost:3000' });
      await sleep(3000);

      const shot1 = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(outDir, 'start_page_full.png'), Buffer.from(shot1.data, 'base64'));
      console.log("Captured start_page_full.png");

      // 2. Open Student Login Modal
      await send('Runtime.evaluate', {
        expression: `
          const buttons = Array.from(document.querySelectorAll('button, div'));
          const studentBtn = buttons.find(b => b.textContent && b.textContent.includes('მოსწავლე'));
          if (studentBtn) studentBtn.click();
        `
      });
      await sleep(1500);

      const shot2 = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(outDir, 'login_modal.png'), Buffer.from(shot2.data, 'base64'));
      console.log("Captured login_modal.png");

      // 3. Set student session in localStorage and navigate to /student
      await send('Runtime.evaluate', {
        expression: `
          localStorage.setItem('login', JSON.stringify({ role: 'student', user_ID: '61950001828', loginTime: Date.now() }));
          localStorage.setItem('studentId', '61950001828');
          localStorage.setItem('classId', '6321e29783314d3175cf1dfb');
        `
      });
      await send('Page.navigate', { url: 'http://localhost:3000/student' });
      await sleep(4000);

      const shot3 = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(outDir, 'student_dashboard.png'), Buffer.from(shot3.data, 'base64'));
      console.log("Captured student_dashboard.png");

      ws.close();
    }
  } catch (err) {
    console.error("CDP error:", err);
  } finally {
    try { execSync(`taskkill /F /T /PID ${chrome.pid}`); } catch (e) {}
    try { execSync(`taskkill /F /T /PID ${dev.pid}`); } catch (e) {}
  }
}

run().catch(console.error);
