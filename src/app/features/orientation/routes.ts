import {Routes} from '@angular/router';
import {MainLayout} from '../../layout/main-layout/main-layout';

export const ORIENTATION_ROUTES: Routes = [
  {
    path: 'orientation',
    component: MainLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./views/orientation/orientation.page').then(m => m.OrientationPage)
      }
    ]
  }
];
