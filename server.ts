import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const CACHE_TTL_MS = 15 * 60 * 1000;

interface CacheEntry {
  expiresAt: number;
  payload: unknown;
}

const weatherCache = new Map<string, CacheEntry>();

function getMapsApiKey(): string {
  return (
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

function setWeatherCache(key: string, payload: unknown) {
  if (weatherCache.size >= 100) {
    const oldestKey = weatherCache.keys().next().value;
    if (oldestKey) weatherCache.delete(oldestKey);
  }
  weatherCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  });
}

async function fetchWeatherEndpoint(url: URL) {
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': SOLUTION_ID,
    },
  });

  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }

  return { ok: response.ok, status: response.status, statusText: response.statusText, json };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Invalid latitude or longitude.' });
      return;
    }

    const apiKey = getMapsApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
      return;
    }

    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
      currentUrl.searchParams.set('key', apiKey);
      currentUrl.searchParams.set('location.latitude', lat.toFixed(6));
      currentUrl.searchParams.set('location.longitude', lng.toFixed(6));
      currentUrl.searchParams.set('unitsSystem', 'METRIC');

      const hourlyUrl = new URL('https://weather.googleapis.com/v1/forecast/hours:lookup');
      hourlyUrl.searchParams.set('key', apiKey);
      hourlyUrl.searchParams.set('location.latitude', lat.toFixed(6));
      hourlyUrl.searchParams.set('location.longitude', lng.toFixed(6));
      hourlyUrl.searchParams.set('hours', '6');
      hourlyUrl.searchParams.set('pageSize', '6');
      hourlyUrl.searchParams.set('unitsSystem', 'METRIC');

      const [currentRes, hourlyRes] = await Promise.all([
        fetchWeatherEndpoint(currentUrl),
        fetchWeatherEndpoint(hourlyUrl),
      ]);

      const checkQuota = (r: { status: number; json: Record<string, unknown> | null }) => {
        const errObj = r.json?.error as Record<string, unknown> | undefined;
        return r.status === 429 || errObj?.status === 'RESOURCE_EXHAUSTED';
      };

      if (checkQuota(currentRes) || checkQuota(hourlyRes)) {
        res.status(429).json({
          error: {
            status: 'RESOURCE_EXHAUSTED',
            message: 'Google Maps Platform Weather API quota reached.',
          },
        });
        return;
      }

      if (!currentRes.ok) {
        const errObj = currentRes.json?.error as Record<string, unknown> | undefined;
        res.status(currentRes.status).json({
          error: {
            status: errObj?.status || 'WEATHER_API_ERROR',
            message:
              (errObj?.message as string) ||
              `Weather API error: ${currentRes.status} ${currentRes.statusText}`,
          },
        });
        return;
      }

      const payload = {
        current: currentRes.json,
        hourly: hourlyRes.ok && hourlyRes.json ? hourlyRes.json.forecastHours || [] : [],
        timeZone: (currentRes.json?.timeZone as { id?: string } | undefined)?.id || 'Asia/Kolkata',
      };

      setWeatherCache(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      res.status(502).json({
        error: {
          status: 'UPSTREAM_ERROR',
          message: err instanceof Error ? err.message : 'Unable to reach Weather API.',
        },
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FuelLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
