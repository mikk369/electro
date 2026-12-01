// pm2 config: `pm2 start ecosystem.config.js`, then `pm2 save`
module.exports = {
  apps: [
    {
      name: 'electro',
      script: 'server.js',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        PORT: 3456, // change to the port your host gives you
      },
      max_memory_restart: '300M',
    },
  ],
};
