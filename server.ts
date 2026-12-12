import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import handler, {
  getAqiMeta,
  getWaqiToken,
  readFreshCache,
  summarizeStations,
} from './api/air.js';
import insightHandler from './api/insight.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function buildBaselineStations() {
  const baseline = [
    { id: 'sukhbaatar', name: 'Сүхбаатар', district: 'Төв талбай', aqi: 42, pm25: 10, pm10: 28, temp: -4, wind: 4.2, lat: 47.9188, lng: 106.9176, mapTop: '46%', mapLeft: '50%' },
    { id: 'zaisan', name: 'Зайсан', district: 'Хан-Уул', aqi: 28, pm25: 7, pm10: 19, temp: -3, wind: 4.8, lat: 47.8868, lng: 106.9163, mapTop: '76%', mapLeft: '52%' },
    { id: 'ikhtenger', name: 'Их Тэнгэр', district: 'Баянзүрх', aqi: 31, pm25: 8, pm10: 21, temp: -3, wind: 4.5, lat: 47.8895, lng: 106.9522, mapTop: '78%', mapLeft: '74%' },
    { id: 'yarmag', name: 'Яармаг', district: 'Хан-Уул', aqi: 36, pm25: 9, pm10: 24, temp: -4, wind: 4.1, lat: 47.8886, lng: 106.8425, mapTop: '74%', mapLeft: '26%' },
    { id: 'bayanzurkh', name: 'Баянзүрх', district: 'Офицер', aqi: 76, pm25: 24, pm10: 48, temp: -6, wind: 2.8, lat: 47.9165, lng: 106.9765, mapTop: '48%', mapLeft: '78%' },
    { id: '100ail', name: '100 айл', district: 'Сүхбаатар', aqi: 118, pm25: 44, pm10: 82, temp: -9, wind: 1.9, lat: 47.9348, lng: 106.9241, mapTop: '24%', mapLeft: '52%' },
    { id: '1khoroolol', name: '1-р хороолол', district: 'Баянгол', aqi: 142, pm25: 56, pm10: 96, temp: -11, wind: 1.5, lat: 47.9178, lng: 106.8371, mapTop: '36%', mapLeft: '22%' },
    { id: 'bayankhoshuu', name: 'Баянхошуу', district: 'Сонгинохайрхан', aqi: 218, pm25: 168, pm10: 215, temp: -18, wind: 1.1, lat: 47.9585, lng: 106.8286, mapTop: '16%', mapLeft: '18%' },
  ];

  return baseline.map((item) => {
    const meta = getAqiMeta(item.aqi);
    const pct = Math.min(96, Math.max(3, Math.round((item.aqi / 300) * 85 + 3)));
    return {
      ...item,
      level: meta.level,
      mode: meta.mode,
      range: meta.range,
      markerLeft: `${pct}%`,
      time: null,
    };
  });
}

function buildBaselineHistory(currentAvg: number, stationCount: number) {
  const now = Date.now();
  const offsets = [132, 124, 110, 96, 82, 74, 68, 78, 95, 118, 108, 92, 84, 72, 64, 58, 62, 70, 88, 102, 114, 105, 94, currentAvg];
  return offsets.map((val, idx) => {
    const at = new Date(now - (offsets.length - 1 - idx) * 60 * 60 * 1000).toISOString();
    return {
      at,
      avgAqi: val,
      level: getAqiMeta(val).level,
      stationCount,
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/air', async (req, res) => {
    if (getWaqiToken()) {
      await handler(req, res);
      return;
    }

    // Without WAQI_TOKEN in local preview, still serve fresh Firestore cache if available
    try {
      const cached = await readFreshCache();
      if (cached) {
        res.status(200).json(cached);
        return;
      }
    } catch {
      // Fall back to baseline preview data when Firestore/WAQI_TOKEN are unavailable
    }

    const stations = buildBaselineStations();
    const summary = summarizeStations(stations);
    const updatedAt = new Date().toISOString();
    const history = buildBaselineHistory(summary.avgAqi, stations.length);
    res.status(200).json({
      stations,
      ...summary,
      updatedAt,
      history,
      source: 'preview-fallback',
    });
  });

  app.get('/api/insight', async (req, res) => {
    await insightHandler(req, res);
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
