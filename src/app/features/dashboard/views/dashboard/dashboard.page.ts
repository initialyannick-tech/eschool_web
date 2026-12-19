import {Component, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {RouterLink} from '@angular/router';
import {ReportingService} from '../../../reporting/services/reporting.service';

/**
 * Tableau de bord par profil (§10.1 / §19) : direction, administration,
 * enseignant, comptable et famille, selon les permissions de l'utilisateur.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss']
})
export class DashboardPage {

  private readonly reporting = inject(ReportingService);

  isLoading = true;
  errorMessage = '';
  data: any = null;

  ngOnInit() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      this.data = (await this.reporting.dashboard()).data;
    } catch (error: any) {
      this.errorMessage = error?.error?.message || 'Impossible de charger le tableau de bord.';
    } finally {
      this.isLoading = false;
    }
  }

  get sections(): any {
    return this.data?.sections ?? {};
  }

  get hasSections(): boolean {
    return Object.keys(this.sections).length > 0;
  }

  money(value: number | null | undefined): string {
    return new Intl.NumberFormat('fr-FR').format(Number(value ?? 0));
  }

  number(value: number | null | undefined, digits = 1): string {
    if (value === null || value === undefined) return '—';
    return new Intl.NumberFormat('fr-FR', {maximumFractionDigits: digits}).format(Number(value));
  }

  fillRate(classe: any): number {
    return classe.capacite ? Math.min(100, Math.round(classe.total * 100 / classe.capacite)) : 0;
  }

  statusLabel(statut: string): string {
    return ({
      preinscrite: 'Préinscrits', dossier_depose: 'Dossiers déposés', verifiee: 'Vérifiés', validee: 'Validés',
      impayee: 'Impayées', partiellement_payee: 'Partiellement payées', reglee: 'Réglées'
    } as Record<string, string>)[statut] ?? statut;
  }

  entries(value: Record<string, number> | null | undefined): {key: string; value: number}[] {
    return value ? Object.entries(value).map(([key, count]) => ({key, value: count})) : [];
  }
}
