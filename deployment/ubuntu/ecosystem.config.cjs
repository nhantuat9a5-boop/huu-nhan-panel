const path = require('path');

module.exports = {
  apps: [
    {
      name: 'huu-nhan-panel-api',
      cwd: path.resolve(__dirname, '../../backend'),
      script: 'dist/server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
      },
    },
  ],
};
