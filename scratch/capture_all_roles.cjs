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

  for (let i = 0; i < 20; i++) {
    await sleep(1500);
    try {
      const res = execSync('curl -s -o NUL -w "%{http_code}" http://localhost:3000', { timeout: 2000 }).toString();
      if (res.trim() === '200') break;
    } catch (e) {}
  }

  const chrome = spawn(chromePath, [
    '--headless',
    '--disable-gpu',
    '--remote-debugging-port=9223',
    '--window-size=1366,850',
    'about:blank'
  ]);

  await sleep(2000);

  try {
    const list = await httpGet('http://127.0.0.1:9223/json');
    const wsUrl = list[0].webSocketDebuggerUrl;
    const WS = globalThis.WebSocket;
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

    // 1. Start page full
    await send('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(3500);
    const shotStart = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, '01_portal_main.png'), Buffer.from(shotStart.data, 'base64'));
    console.log("Captured 01_portal_main.png");

    // 2. Admin dashboard
    await send('Runtime.evaluate', {
      expression: `
        localStorage.clear();
        localStorage.setItem('login', JSON.stringify({ role: 'superadmin', user_ID: 'admin', loginTime: Date.now() }));
      `
    });
    await send('Page.navigate', { url: 'http://localhost:3000/admin' });
    await sleep(4000);
    const shotAdmin = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, '02_admin_panel.png'), Buffer.from(shotAdmin.data, 'base64'));
    console.log("Captured 02_admin_panel.png");

    // 3. Teacher dashboard
    await send('Runtime.evaluate', {
      expression: `
        localStorage.clear();
        localStorage.setItem('login', JSON.stringify({ role: 'teacher', user_ID: '6321e2dd83314d3175cf1ebb', loginTime: Date.now() }));
        localStorage.setItem('teacherId', '6321e2dd83314d3175cf1ebb');
      `
    });
    await send('Page.navigate', { url: 'http://localhost:3000/teacher' });
    await sleep(4000);
    const shotTeacher = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, '03_teacher_panel.png'), Buffer.from(shotTeacher.data, 'base64'));
    console.log("Captured 03_teacher_panel.png");

    // 4. Student dashboard
    await send('Runtime.evaluate', {
      expression: `
        localStorage.clear();
        localStorage.setItem('login', JSON.stringify({ role: 'student', user_ID: '61950001828', loginTime: Date.now() }));
        localStorage.setItem('studentId', '61950001828');
        localStorage.setItem('classId', '6321e29783314d3175cf1dfb');
      `
    });
    await send('Page.navigate', { url: 'http://localhost:3000/student' });
    await sleep(4000);
    const shotStudent = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, '04_student_panel.png'), Buffer.from(shotStudent.data, 'base64'));
    console.log("Captured 04_student_panel.png");

    // 5. Student Daily Timeline tab
    await send('Runtime.evaluate', {
      expression: `
        const tabs = Array.from(document.querySelectorAll('button, div, span'));
        const timelineTab = tabs.find(t => t.textContent && t.textContent.includes('დღის განრიგი'));
        if (timelineTab) timelineTab.click();
      `
    });
    await sleep(2500);
    const shotTimeline = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, '05_student_timeline.png'), Buffer.from(shotTimeline.data, 'base64'));
    console.log("Captured 05_student_timeline.png");

    ws.close();
  } catch (err) {
    console.error("Error capturing extra screens:", err);
  } finally {
    try { execSync(`taskkill /F /T /PID ${chrome.pid}`); } catch (e) {}
    try { execSync(`taskkill /F /T /PID ${dev.pid}`); } catch (e) {}
  }
}

run().catch(console.error);
