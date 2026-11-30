const { spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.join(__dirname, 'screenshots');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function capture() {
  console.log("Starting Next.js dev server...");
  const dev = spawn('npm.cmd', ['run', 'dev'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: '3000' },
    stdio: 'pipe',
    shell: true
  });

  dev.stdout.on('data', data => {
    // console.log(`[Next]: ${data}`);
  });

  // Wait for server to be ready
  let ready = false;
  for (let i = 0; i < 30; i++) {
    await sleep(2000);
    try {
      const res = execSync('curl -s -o NUL -w "%{http_code}" http://localhost:3000', { timeout: 3000 }).toString();
      if (res.trim() === '200') {
        console.log("Server is ready on http://localhost:3000!");
        ready = true;
        break;
      }
    } catch (e) {}
  }

  if (ready) {
    const shot1 = path.join(outDir, 'start_page.png');
    console.log("Taking screenshot of start page...");
    execSync(`"${chromePath}" --headless --disable-gpu --window-size=1280,850 --screenshot="${shot1}" http://localhost:3000`, { timeout: 15000 });
    console.log("Saved start page screenshot:", fs.existsSync(shot1));
  } else {
    console.log("Dev server did not start in time.");
  }

  // Kill dev process tree
  try {
    execSync(`taskkill /F /T /PID ${dev.pid}`);
  } catch (e) {}
}

capture().catch(console.error);
