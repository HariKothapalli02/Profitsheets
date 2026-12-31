import app from '../backend/index.js';

export default async function handler(req, res) {
  // Handle URL normalization if stripped by serverless rewrites.
  // MongoDB connects lazily inside mongoDao only for DB-backed routes so pure market-data endpoints skip cold DB RTT.
  if (req.url && !req.url.startsWith('/api')) {
    req.url = '/api' + (req.url.startsWith('/') ? req.url : '/' + req.url);
  }

  return app(req, res);
}

