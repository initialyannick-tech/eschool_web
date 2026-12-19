import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {AuditService} from '../../services/audit.service';

@Component({
  selector: 'app-journal-activite',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './journal-activite.page.html',
  styleUrls: ['./journal-activite.page.scss']
})
export class JournalActivitePage extends ModulePageBase<'journal'> {
  private readonly audit = inject(AuditService);

  activeTab: 'journal' = 'journal';
  logs: any[] = [];
  meta = {current_page: 1, last_page: 1, total: 0};
  references: {actions: string[]; modules: string[]} = {actions: [], modules: []};
  filters = {module: '', action: '', date_debut: '', date_fin: '', recherche: ''};
  expandedId: number | null = null;

  get visibleTabs(): 'journal'[] {
    return ['journal'];
  }

  ngOnInit(): void {
    void this.loadAll();
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    await Promise.all([
      this.load(async () => { this.references = (await this.audit.references()).data; }),
      this.loadLogs(1)
    ]);
    this.isLoading = false;
  }

  async loadLogs(page = 1): Promise<void> {
    await this.load(async () => {
      const response = await this.audit.logs(this.filters, page);
      this.logs = response.data;
      this.meta = response.meta;
    });
  }

  resetFilters(): void {
    this.filters = {module: '', action: '', date_debut: '', date_fin: '', recherche: ''};
    void this.loadLogs(1);
  }

  toggle(log: any): void {
    this.expandedId = this.expandedId === log.id ? null : log.id;
  }

  hasDetails(log: any): boolean {
    return !!(log.anciennes_valeurs || log.nouvelles_valeurs);
  }

  changedKeys(log: any): string[] {
    return [...new Set([...Object.keys(log.anciennes_valeurs ?? {}), ...Object.keys(log.nouvelles_valeurs ?? {})])];
  }

  display(value: unknown): string {
    if (value === null || value === undefined || value === '') return '—';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }

  actionLabel(action: string): string {
    const labels: Record<string, string> = {
      connexion: 'Connexion', deconnexion: 'Déconnexion', creation: 'Création', modification: 'Modification',
      suppression: 'Suppression', validation: 'Validation', paiement: 'Paiement', annulation: 'Annulation',
      export: 'Export', sauvegarde: 'Sauvegarde', restauration: 'Restauration'
    };
    return labels[action] ?? action;
  }

  actionTone(action: string): string {
    const tones: Record<string, string> = {
      creation: 'success', validation: 'success', paiement: 'success', modification: 'warning',
      suppression: 'danger', annulation: 'danger', export: 'info', connexion: 'info', sauvegarde: 'info'
    };
    return tones[action] ?? '';
  }
}
