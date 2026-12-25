import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Expose only the static site asset directories and HTML entry points.
app.use('/assets', express.static(path.join(__dirname, 'assets')));
for (const dir of ['js', 'stories', 'styles']) {
  app.use(`/${dir}`, express.static(path.join(__dirname, dir), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
    }
  }));
}
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three')));

app.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/index.html', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/player.html', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'player.html'));
});

app.get('/firebase-applet-config.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'firebase-applet-config.json'));
});

app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
