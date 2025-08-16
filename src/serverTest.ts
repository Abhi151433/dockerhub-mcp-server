// src/serverTest.ts
import express from 'express';
import * as impl from './tools/implementations.js';

const app = express();
app.use(express.json());

app.post('/test/docker_search_images', async (req, res) => {
  const { query, pageSize, page } = req.body;
  try {
    const results = await impl.searchImages(query, pageSize, page);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.listen(7778, () => console.log('Test HTTP server running on port 7778'));
