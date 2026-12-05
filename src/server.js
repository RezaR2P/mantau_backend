const app = require('./app');
const env = require('./config/env');
const offlineMonitor = require('./jobs/offlineMonitor');

app.listen(env.port, (err) => {
  if (err) throw err;
  console.log(`API di port ${env.port}`);
  offlineMonitor.start();
});
