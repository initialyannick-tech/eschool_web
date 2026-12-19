import {Routes} from '@angular/router';
import {MainLayout} from '../../layout/main-layout/main-layout';

export const FINANCE_ROUTES: Routes = [
  {
    path: 'finance',
    component: MainLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./views/finance/finance.page').then(m => m.FinancePage)
      },
      {
        path: 'complements',
        loadComponent: () => import('./views/finance-complements/finance-complements.page').then(m => m.FinanceComplementsPage)
      }
    ]
  }
];
