import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Routes avec paramètres : rendues à la demande (le prérendu exige getPrerenderParams).
  {
    path: 'admin/enseignants/detail/:id',
    renderMode: RenderMode.Server
  },
  {
    path: 'pedagogie/detail/:code',
    renderMode: RenderMode.Server
  },
  {
    path: '**',
    renderMode: RenderMode.Client
  }
];
