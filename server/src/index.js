require('dotenv').config();
const { createApp } = require('./app');
const store = require('./store');

const port = process.env.PORT || 4000;
store.init().then((backend) => {
  createApp().listen(port, () => {
    console.log(`Family School Organizer API on http://localhost:${port} (store: ${backend})`);
  });
});
