import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Proxy NHL API requests server-side (following redirects) to avoid CORS issues.
 */
function createNhlProxy(targetBase: string): express.RequestHandler {
  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const targetUrl = `${targetBase}${req.url}`;
    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        redirect: 'follow',
        headers: {
          accept: req.get('accept') ?? 'application/json',
        },
      });

      const contentType = upstream.headers.get('content-type');
      if (contentType) {
        res.setHeader('content-type', contentType);
      }

      const body = await upstream.arrayBuffer();
      res.status(upstream.status).send(Buffer.from(body));
    } catch (error) {
      console.error(`NHL proxy error for ${targetUrl}:`, error);
      res.status(502).json({ error: 'Upstream NHL API request failed' });
    }
  };
}

app.use('/api-web/nhl', createNhlProxy('https://api-web.nhle.com/v1'));
app.use('/api/nhl', createNhlProxy('https://api.nhle.com'));

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
