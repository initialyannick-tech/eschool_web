import {Routes} from '@angular/router';
import {MainLayout} from '../../layout/main-layout/main-layout';

export const PARAMETRE_ROUTES: Routes = [
  {
    path: 'settings',
    component: MainLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./views/parametres/parametres.page').then(m => m.ParametresPage)
      }
    ]
  }
];
