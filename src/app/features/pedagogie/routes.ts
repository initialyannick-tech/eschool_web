import {Routes} from '@angular/router';
import {MainLayout} from '../../layout/main-layout/main-layout';

export const PEDAGOGIE_ROUTES: Routes = [
  {
    path: 'pedagogie',
    component: MainLayout,
    children: [{
      path: 'list-classe',
      loadComponent: () => import('./views/list-classe/list-classe.page').then(m => m.ListClassePage)
    },

      {
        path: 'list-parent',
        loadComponent: () => import('./views/list-parent/list-parent.page').then(m => m.ListParentPage)
      },

      {
        path: 'list-eleve',
        loadComponent: () => import('./views/list-eleve/list-eleve.page').then(m => m.ListElevePage)
      },

      {
        path: 'detail/:code',
        loadComponent: () => import('./views/detail-eleve/detail-eleve.page').then(m => m.DetailElevePage)
      },

      {
        path: 'list-matiere',
        loadComponent: () => import('./views/list-matiere/list-matiere.page').then(m => m.ListMatierePage)
      },

      {
        path: 'list-salle',
        loadComponent: () => import('./views/list-salle/list-salle.page').then(m => m.ListSallePage)
      },

      {
        path: 'emploi-du-temps',
        loadComponent: () => import('./views/emploi-du-temps/emploi-du-temps.page').then(m => m.EmploiDuTempsPage)
      },

      {
        path: 'inscriptions',
        loadComponent: () => import('./views/inscriptions/inscriptions.page').then(m => m.InscriptionsPage)
      },

      {
        path: 'discipline',
        loadComponent: () => import('./views/discipline/discipline.page').then(m => m.DisciplinePage)
      },

      {
        path: 'cahier-textes',
        loadComponent: () => import('./views/cahier-textes/cahier-textes.page').then(m => m.CahierTextesPage)
      },

      {
        path: 'examens',
        loadComponent: () => import('./views/examens/examens.page').then(m => m.ExamensPage)
      },

      {
        path: 'suivi-scolaire',
        loadComponent: () => import('./views/suivi-scolaire/suivi-scolaire.page').then(m => m.SuiviScolairePage)
      }
    ]
  }
];
