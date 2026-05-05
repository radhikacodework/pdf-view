const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());


// ✅ Route 1
app.get('/', (req, res) => {
  res.send('Backend is running');
});


// ✅ Dummy data generator
function generateChunk(chunkNumber, sizeInKB = 1000) {
  const data = [];

  const rowSize = 200;
  const rowsNeeded = Math.floor((sizeInKB * 1024) / rowSize);

  for (let i = 0; i < rowsNeeded; i++) {
    data.push(
      `Chunk ${chunkNumber} | Row ${i} | ${'DATA_'.repeat(30)}`
    );
  }

  return data;
}


// ✅ Route 2 (IMPORTANT: before listen)
app.get('/chunk/:id', async (req, res) => {
  const chunkId = Number(req.params.id);

  console.log('Chunk API HIT:', chunkId); // debug

  const data = generateChunk(chunkId, 200); // use real data

  res.json({
    chunkNumber: chunkId,
    data: data
  });
});


app.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  let chunkId = 1;
  const maxChunks = 100; // 👈 same as your loop

  console.log('SSE client connected');

  const interval = setInterval(() => {
    const data = generateChunk(chunkId, 200);

    res.write(`data: ${JSON.stringify({
      chunkNumber: chunkId,
      data: data
    })}\n\n`);

    console.log('Sent chunk', chunkId);

    chunkId++;

    if (chunkId >= maxChunks) {
      clearInterval(interval);
      res.write(`event: done\ndata: done\n\n`);
      res.end();
      console.log('SSE completed');
    }
  }, 1500); // faster than 1 sec (optional)
});


// ✅ Start server (LAST)
app.listen(3000, () => {
  console.log('Server running at http://localhost:3000');
});
