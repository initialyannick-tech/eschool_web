import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {CahierTexteService} from '../../services/cahier-texte.service';

type CahierTab = 'seances' | 'saisie' | 'avancement';

@Component({
  selector: 'app-cahier-textes',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './cahier-textes.page.html',
  styleUrls: ['./cahier-textes.page.scss']
})
export class CahierTextesPage extends ModulePageBase<CahierTab> {
  private readonly service = inject(CahierTexteService);

  activeTab: CahierTab = 'seances';
  references: any = {enseignant: false, peut_saisir: false, peut_viser: false, annees_scolaires: [], classes: [], matieres: [], creneaux: []};
  entries: any[] = [];
  meta = {current_page: 1, last_page: 1, total: 0};
  filters = {annee_scolaire_id: '', classe_id: '', matiere_id: '', date_debut: '', date_fin: '', non_vises: false};
  form = this.emptyForm();
  selectedSlotId = '';
  expandedId: number | null = null;
  progress: any = {semaines_ecoulees: 0, lignes: []};
  progressYear = '';
  progressClass = '';

  ngOnInit(): void {
    void this.loadAll();
  }

  get visibleTabs(): CahierTab[] {
    const tabs: CahierTab[] = ['seances'];
    if (this.references.peut_saisir) tabs.push('saisie');
    tabs.push('avancement');
    return tabs;
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    await this.load(async () => {
      this.references = (await this.service.references()).data;
      const active = this.references.annees_scolaires.find((year: any) => year.active);
      if (active) {
        this.filters.annee_scolaire_id ||= String(active.id);
        this.progressYear ||= String(active.id);
      }
    });
    await Promise.all([this.loadEntries(1), this.loadProgress()]);
    this.isLoading = false;
  }

  async loadEntries(page = 1): Promise<void> {
    await this.load(async () => {
      const response = await this.service.list(this.filters, page);
      this.entries = response.data;
      this.meta = response.meta;
    });
  }

  async loadProgress(): Promise<void> {
    if (!this.progressYear) return;
    await this.load(async () => { this.progress = (await this.service.progress(this.progressYear, this.progressClass)).data; });
  }

  classesForYear(yearId: string): any[] {
    return this.references.classes.filter((classe: any) => !yearId || String(classe.annee_scolaire_id) === String(yearId));
  }

  applySlot(): void {
    const slot = this.references.creneaux.find((item: any) => String(item.id) === String(this.selectedSlotId));
    if (!slot) return;
    this.form.classe_id = String(slot.classe_id);
    this.form.matiere_id = String(slot.matiere_id);
    this.form.emploi_du_temps_id = slot.id;
    this.form.heure_debut = slot.heure_debut;
    this.form.heure_fin = slot.heure_fin;
  }

  edit(entry: any): void {
    this.form = {
      id: entry.id,
      classe_id: String(entry.classe_id), matiere_id: String(entry.matiere_id), emploi_du_temps_id: entry.emploi_du_temps_id,
      date_seance: entry.date_seance, heure_debut: entry.heure_debut ?? '', heure_fin: entry.heure_fin ?? '',
      chapitre: entry.chapitre, theme: entry.theme ?? '', contenu: entry.contenu, objectifs: entry.objectifs ?? '',
      devoirs: entry.devoirs ?? '', date_remise_devoirs: entry.date_remise_devoirs ?? '', exercices: entry.exercices ?? '',
      observations: entry.observations ?? ''
    };
    this.selectedSlotId = '';
    this.activeTab = 'saisie';
  }

  resetForm(): void {
    this.form = this.emptyForm();
    this.selectedSlotId = '';
  }

  async save(): Promise<void> {
    const {id, ...payload} = this.form;
    const saved = await this.performSave(async () => {
      await this.service.save(this.cleanPayload(payload, ['classe_id', 'matiere_id']), id);
    }, id ? 'Séance mise à jour.' : 'Séance enregistrée dans le cahier de textes.');
    if (saved) {
      this.resetForm();
      this.activeTab = 'seances';
      await Promise.all([this.loadEntries(1), this.loadProgress()]);
    }
  }

  async remove(entry: any): Promise<void> {
    const confirmation = await Swal.fire({
      title: 'Supprimer la séance',
      text: `Supprimer la séance du ${entry.date_seance} (${entry.chapitre}) ?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Non'
    });
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      await this.service.delete(entry.id);
      await this.loadEntries(this.meta.current_page);
    }, 'Séance supprimée.');
  }

  async sign(entry: any): Promise<void> {
    const result = await Swal.fire({
      title: 'Viser la séance',
      input: 'textarea',
      inputLabel: 'Commentaire de la direction (facultatif)',
      showCancelButton: true,
      confirmButtonText: 'Viser',
      cancelButtonText: 'Annuler'
    });
    if (!result.isConfirmed) return;
    await this.performSave(async () => {
      await this.service.sign(entry.id, result.value ?? '');
      await Promise.all([this.loadEntries(this.meta.current_page), this.loadProgress()]);
    }, 'Séance visée.');
  }

  toggle(entry: any): void {
    this.expandedId = this.expandedId === entry.id ? null : entry.id;
  }

  progressTone(taux: number | null): string {
    if (taux === null) return '';
    return taux >= 80 ? '' : taux >= 50 ? 'bar-list__fill--gold' : 'bar-list__fill--red';
  }

  dayLabel(day: string): string {
    return day ? day.charAt(0).toUpperCase() + day.slice(1) : '';
  }

  private emptyForm(): any {
    return {
      id: undefined, classe_id: '', matiere_id: '', emploi_du_temps_id: null, date_seance: this.today(), heure_debut: '', heure_fin: '',
      chapitre: '', theme: '', contenu: '', objectifs: '', devoirs: '', date_remise_devoirs: '', exercices: '', observations: ''
    };
  }
}
