import {CommonModule} from '@angular/common';
import {Component, inject, input} from '@angular/core';
import {DossierScolaireService} from '../../../services/dossier-scolaire.service';

/**
 * Parcours de l'élève (§6.5) : assiduité ou résultats selon le mode.
 */
@Component({
  selector: 'app-parcours-eleve',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './parcours-eleve.component.html',
  styleUrls: ['./parcours-eleve.component.scss']
})
export class ParcoursEleveComponent {
  private readonly dossier = inject(DossierScolaireService);

  eleveId = input.required<number>();
  mode = input<'absences' | 'resultats'>('resultats');

  isLoading = true;
  errorMessage = '';
  parcours: any = null;

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading = true;
    try {
      this.parcours = (await this.dossier.parcours(this.eleveId())).data;
    } catch (error: any) {
      this.errorMessage = error?.error?.message || 'Impossible de charger le parcours de l’élève.';
    } finally {
      this.isLoading = false;
    }
  }

  statusLabel(statut: string): string {
    return ({absent_justifie: 'Absence justifiée', absent_non_justifie: 'Absence non justifiée', retard: 'Retard'} as Record<string, string>)[statut] ?? statut;
  }

  statusTone(statut: string): string {
    return ({absent_justifie: 'warning', absent_non_justifie: 'danger', retard: 'orange'} as Record<string, string>)[statut] ?? '';
  }

  decisionLabel(decision?: string | null): string {
    return ({admis: 'Admis', redouble: 'Redouble', passage_conditionnel: 'Passage conditionnel', a_suivre: 'À suivre'} as Record<string, string>)[decision ?? ''] ?? '—';
  }

  format(value: number | string | null | undefined): string {
    if (value === null || value === undefined || value === '') return '—';
    return new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2}).format(Number(value));
  }
}
