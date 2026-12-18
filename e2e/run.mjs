import {spawn, spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {verifyStore} from './flow.mjs';

const jar = fileURLToPath(new URL('../target/waymark.jar',import.meta.url));
// Resolve Windows Java launchers to the real JVM so teardown stops the server too.
const settings = spawnSync('java', ['-XshowSettings:properties','-version'], {encoding:'utf8', windowsHide:true});
if (settings.error) throw settings.error;
const home = settings.stderr.match(/java\.home = (.+)/)?.[1].trim();
const java = home ? join(home,'bin',process.platform === 'win32' ? 'java.exe' : 'java') : 'java';
const app = spawn(java,['-jar',jar,'--server.address=127.0.0.1','--server.port=0',
  '--spring.datasource.url=jdbc:h2:mem:browser;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE',
  '--spring.datasource.username=sa','--spring.datasource.password=','--shop.secure-cookie=false'],
  {windowsHide:true,stdio:['ignore','pipe','inherit']});
const ready = new Promise((resolve,reject) => {
  const timer = setTimeout(() => reject(new Error('Timed out starting Spring Boot')),60000);
  app.stdout.on('data',chunk => {
    const match = chunk.toString().match(/Tomcat started on port (\d+)/);
    if (match) {clearTimeout(timer); resolve('http://127.0.0.1:' + match[1] + '/');}
  });
  app.on('error', error => { clearTimeout(timer); reject(error); });
  app.on('exit', () => { clearTimeout(timer); reject(new Error('Application exited during startup. Run Maven package first.')); });
});
try {
  await verifyStore(await ready);
} finally {
  if (app.pid && app.exitCode === null) {
    const stopped = once(app,'exit');
    app.kill();
    await stopped;
  }
}
