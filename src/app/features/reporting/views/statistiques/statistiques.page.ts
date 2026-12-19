import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {saveBlob} from '../../../../shared/utils/download';
import {DocumentPrintService} from '../../../../core/services/document-print.service';
import {ReportingService} from '../../services/reporting.service';

type StatTab = 'scolaires' | 'financieres' | 'rapports';

@Component({
  selector: 'app-statistiques',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './statistiques.page.html',
  styleUrls: ['./statistiques.page.scss']
})
export class StatistiquesPage extends ModulePageBase<StatTab> {
  private readonly reporting = inject(ReportingService);
  private readonly printer = inject(DocumentPrintService);

  activeTab: StatTab = 'scolaires';
  references: any = {annees_scolaires: [], classes: [], droits: {}};
  filters = {annee_scolaire_id: '', classe_id: ''};
  school: any = null;
  finance: any = null;

  catalogue: {rapports: any[]; formats: string[]} = {rapports: [], formats: []};
  selectedReport: any = null;
  reportFilters = {annee_scolaire_id: '', classe_id: '', date_debut: '', date_fin: ''};
  preview: any = null;

  ngOnInit(): void {
    void this.loadAll();
  }

  get visibleTabs(): StatTab[] {
    const tabs: StatTab[] = [];
    if (this.references.droits.scolaires) tabs.push('scolaires');
    if (this.references.droits.financieres) tabs.push('financieres');
    if (this.catalogue.rapports.length) tabs.push('rapports');
    return tabs;
  }

  get reportGroups(): {groupe: string; rapports: any[]}[] {
    const groups: Record<string, any[]> = {};
    this.catalogue.rapports.forEach(rapport => (groups[rapport.groupe] ??= []).push(rapport));
    return Object.entries(groups).map(([groupe, rapports]) => ({groupe, rapports}));
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    await Promise.all([
      this.load(async () => {
        this.references = (await this.reporting.references()).data;
        const active = this.references.annees_scolaires.find((year: any) => year.active);
        if (active) {
          this.filters.annee_scolaire_id ||= String(active.id);
          this.reportFilters.annee_scolaire_id ||= String(active.id);
        }
      }),
      this.load(async () => { this.catalogue = (await this.reporting.reports()).data; })
    ]);
    await this.loadStats();
    this.isLoading = false;
    this.ensureVisibleTab('scolaires');
  }

  async loadStats(): Promise<void> {
    const jobs: Promise<void>[] = [];
    if (this.references.droits.scolaires) jobs.push(this.load(async () => { this.school = (await this.reporting.schoolStats(this.filters)).data; }));
    if (this.references.droits.financieres) jobs.push(this.load(async () => { this.finance = (await this.reporting.financialStats({annee_scolaire_id: this.filters.annee_scolaire_id})).data; }));
    await Promise.all(jobs);
  }

  classesForYear(yearId: string): any[] {
    return this.references.classes.filter((classe: any) => !yearId || String(classe.annee_scolaire_id) === String(yearId));
  }

  percent(part: number, total: number): number {
    return total > 0 ? Math.round(part * 1000 / total) / 10 : 0;
  }

  maxOf(items: any[], ...keys: string[]): number {
    return Math.max(1, ...items.flatMap(item => keys.map(key => Number(item[key] ?? 0))));
  }

  rate(value: number | null | undefined): string {
    return value === null || value === undefined ? '—' : `${this.formatNumber(value, 1)} %`;
  }

  // ------------------------------------------------------------ Rapports

  selectReport(rapport: any): void {
    this.selectedReport = rapport;
    this.preview = null;
  }

  hasFilter(name: string): boolean {
    return this.selectedReport?.filtres?.includes(name);
  }

  private activeReportFilters(): Record<string, any> {
    const filters: Record<string, any> = {};
    (this.selectedReport?.filtres ?? []).forEach((name: string) => filters[name] = (this.reportFilters as any)[name]);
    return filters;
  }

  async previewReport(): Promise<void> {
    await this.load(async () => { this.preview = (await this.reporting.report(this.selectedReport.code, this.activeReportFilters())).data; });
  }

  async exportReport(format: 'csv' | 'excel'): Promise<void> {
    await this.load(async () => {
      const blob = await this.reporting.exportReport(this.selectedReport.code, this.activeReportFilters(), format);
      saveBlob(blob, `${this.selectedReport.code}.${format === 'excel' ? 'xls' : 'csv'}`);
    });
  }

  async printReport(): Promise<void> {
    try {
      await this.printer.print(async () => {
        const rapport = (await this.reporting.reportPdf(this.selectedReport.code, this.activeReportFilters())).data;
        const e = (value: unknown) => this.printer.escape(value);
        const numeric = (value: unknown) => typeof value === 'number';
        return {
          titre: rapport.titre,
          sousTitre: [rapport.sous_titre, `${rapport.total} ligne(s)`, `édité le ${new Date().toLocaleDateString('fr-FR')}`].filter(Boolean).join(' · '),
          paysage: rapport.colonnes.length > 6,
          corps: `<table><thead><tr>${rapport.colonnes.map((col: string) => `<th>${e(col)}</th>`).join('')}</tr></thead>
            <tbody>${rapport.lignes.map((ligne: any[]) => `<tr>${ligne.map(value => `<td class="${numeric(value) ? 'num' : ''}">${e(numeric(value) ? this.formatNumber(value as number) : value ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        };
      });
    } catch (error) {
      this.showError(error);
    }
  }

  canExport(format: string): boolean {
    return this.catalogue.formats.includes(format);
  }

  cell(value: unknown): string {
    if (typeof value === 'number') return this.formatNumber(value);
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }
}
