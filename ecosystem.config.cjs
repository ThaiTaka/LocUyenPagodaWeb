// PM2 on a 1 vCPU / 1GB VPS: one forked process, restarted if it grows past 300MB.
const app = process.env.APP_DIR || '/srv/locuyen';

module.exports = {
  apps: [
    {
      name: 'locuyen',
      cwd: `${app}/current`,
      script: './dist/server/entry.mjs',
      node_args: `--env-file=${app}/shared/.env --max-old-space-size=256`,
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '300M',
    },
  ],
};
