import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: 'team/:id', renderMode: RenderMode.Client },
  { path: 'player/:id', renderMode: RenderMode.Client },
  { path: 'franchise/new', renderMode: RenderMode.Client },
  { path: 'franchise/:id/game/:gameId', renderMode: RenderMode.Client },
  { path: 'franchise/:id', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Client }
];
