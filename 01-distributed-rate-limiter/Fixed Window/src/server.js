const express = require('express');
const fixedWindow = require('./Limiter/FixedWindow');

const app = express();
app.use(fixedWindow({ limit: 5, windowSec: 10 }));
app.get('/api', (req, res) => res.json({ ok: true }));

app.listen(3000, () => console.log('running on 3000'));