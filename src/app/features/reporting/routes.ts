import {Routes} from '@angular/router';
import {MainLayout} from '../../layout/main-layout/main-layout';

export const REPORTING_ROUTES: Routes = [
  {
    path: 'stats',
    component: MainLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./views/statistiques/statistiques.page').then(m => m.StatistiquesPage)
      }
    ]
  }
];
