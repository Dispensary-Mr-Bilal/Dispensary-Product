// DMS PM2 Production Process Configuration
// PRE-PRODUCTION REFERENCE — Bind to 127.0.0.1 only behind Nginx
module.exports = {
  apps: [
    {
      name: 'dms-erp',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3000',
      instances: 2,
      exec_mode: 'cluster',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      max_memory_restart: '1G',
      merge_logs: true,
      out_file: '/var/log/dms/out.log',
      error_file: '/var/log/dms/error.log',
    },
  ],
};
