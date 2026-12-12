const URL = process.env.TARGET_URL || 'http://localhost:3000/api';
const TOTAL_REQUESTS = 100;

async function runRaceTest() {
  console.log(`Firing ${TOTAL_REQUESTS} concurrent requests at ${URL}...\n`);

  const start = Date.now();

  // Launch all 100 requests simultaneously
  const requests = Array.from({ length: TOTAL_REQUESTS }, () =>
    fetch(URL)
      .then(async (res) => ({
        status: res.status,
        body: await res.json().catch(() => ({})),
      }))
      .catch((err) => ({ status: 'ERR', error: err.message }))
  );

  const results = await Promise.all(requests);
  const durationMs = Date.now() - start;

  // Tally results
  let allowed = 0;
  let blocked = 0;
  let errors = 0;
  const portCounts = {};

  for (const r of results) {
    if (r.status === 200) {
      allowed++;
      const port = r.body.handledByPort || 'unknown';
      portCounts[port] = (portCounts[port] || 0) + 1;
    } else if (r.status === 429) {
      blocked++;
    } else {
      errors++;
    }
  }

  console.log(`Done in ${durationMs}ms`);
  console.log(`Allowed (200): ${allowed}`);
  console.log(`Blocked (429): ${blocked}`);
  if (errors > 0) console.log(`Errors:        ${errors}`);
  console.log('Allowed requests per port:', portCounts);
}

runRaceTest();