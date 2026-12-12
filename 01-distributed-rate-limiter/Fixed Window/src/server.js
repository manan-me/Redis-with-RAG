const express = require('express');
const fixedWindow = require('./Limiter/FixedWindow');
const slidingWindow=require("./Limiter/SlidingWindowNive")
const slidingWindowLua=require("./Limiter/slidingWindow.lua")

const app = express();
const PORT = process.env.PORT || 3000;
// app.use(fixedWindow({ limit: 5, windowSec: 10 }));
// app.use(slidingWindow({ limit: 5, windowSec: 10 }));
app.use(slidingWindowLua({ limit: 5, windowSec: 10 }));
app.get('/api', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log(`running on ${PORT}`));