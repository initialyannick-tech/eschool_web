import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {DisciplineService} from '../../services/discipline.service';

type DisciplineTab = 'journal' | 'nouveau';

@Component({
  selector: 'app-discipline',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './discipline.page.html',
  styleUrls: ['./discipline.page.scss']
})
export class DisciplinePage extends ModulePageBase<DisciplineTab> {
  private readonly service = inject(DisciplineService);

  activeTab: DisciplineTab = 'journal';
  references: any = {types: [], sanctions: [], gravites: [], types_autorises: [], annees_scolaires: [], classes: [], eleves: []};
  events: any[] = [];
  compteurs: Record<string, number> = {};
  meta = {current_page: 1, last_page: 1, total: 0};
  filters = {annee_scolaire_id: '', classe_id: '', eleve_id: '', type: '', statut: ''};
  form = this.emptyForm();
  expandedId: number | null = null;

  readonly typeIcons: Record<string, string> = {
    incident: 'bi-exclamation-triangle', observation: 'bi-eye', sanction: 'bi-shield-exclamation',
    convocation: 'bi-envelope-paper', decision: 'bi-hammer'
  };

  ngOnInit(): void {
    void this.loadAll();
  }

  get visibleTabs(): DisciplineTab[] {
    const tabs: DisciplineTab[] = ['journal'];
    if (this.references.types_autorises.length) tabs.push('nouveau');
    return tabs;
  }

  get allowedTypes(): any[] {
    return this.references.types.filter((type: any) => this.references.types_autorises.includes(type.code));
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    await this.load(async () => {
      this.references = (await this.service.references()).data;
      const active = this.references.annees_scolaires.find((year: any) => year.active);
      if (active && !this.filters.annee_scolaire_id) this.filters.annee_scolaire_id = String(active.id);
      if (!this.form.type && this.allowedTypes.length) this.form.type = this.allowedTypes[0].code;
    });
    await this.loadEvents(1);
    this.isLoading = false;
  }

  async loadEvents(page = 1): Promise<void> {
    await this.load(async () => {
      const response = await this.service.list(this.filters, page);
      this.events = response.data;
      this.compteurs = response.compteurs ?? {};
      this.meta = response.meta;
    });
  }

  filterType(type: string): void {
    this.filters.type = this.filters.type === type ? '' : type;
    void this.loadEvents(1);
  }

  classesForYear(): any[] {
    return this.references.classes.filter((classe: any) => !this.filters.annee_scolaire_id || String(classe.annee_scolaire_id) === String(this.filters.annee_scolaire_id));
  }

  async save(): Promise<void> {
    const payload = this.cleanPayload({...this.form}, ['eleve_id']);
    if (payload['date_convocation']) payload['date_convocation'] = String(payload['date_convocation']).replace('T', ' ');
    const saved = await this.performSave(async () => {
      const response = await this.service.save(payload);
      this.successMessage = response.message + (response.data.parent_notifie ? ' Les responsables ont été notifiés.' : '');
    }, 'Événement enregistré.');
    if (saved) {
      const type = this.form.type;
      this.form = this.emptyForm();
      this.form.type = type;
      this.activeTab = 'journal';
      await this.loadEvents(1);
    }
  }

  async close(event: any): Promise<void> {
    const result = await Swal.fire({
      title: 'Clôturer l’événement',
      input: 'textarea',
      inputLabel: 'Décision / suite donnée',
      inputValue: event.decision ?? '',
      showCancelButton: true,
      confirmButtonText: 'Clôturer',
      cancelButtonText: 'Annuler'
    });
    if (!result.isConfirmed) return;
    await this.performSave(async () => {
      await this.service.close(event.id, result.value ?? '');
      await this.loadEvents(this.meta.current_page);
    }, 'Événement clos.');
  }

  async notify(event: any): Promise<void> {
    await this.performSave(async () => {
      const response = await this.service.notify(event.id);
      this.successMessage = response.message;
      await this.loadEvents(this.meta.current_page);
    }, 'Responsables notifiés.');
  }

  canAct(event: any): boolean {
    return this.references.types_autorises.includes(event.type);
  }

  toggle(event: any): void {
    this.expandedId = this.expandedId === event.id ? null : event.id;
  }

  typeTone(type: string): string {
    return ({incident: 'orange', observation: 'info', sanction: 'danger', convocation: 'warning', decision: 'success'} as Record<string, string>)[type] ?? '';
  }

  private emptyForm(): any {
    return {
      eleve_id: '', type: '', date_evenement: this.today(), titre: '', description: '', gravite: '', sanction: '',
      date_debut: '', date_fin: '', date_convocation: '', lieu: '', decision: '', notifier_parent: true
    };
  }
}
