import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {Etablissement, EtablissementService} from '../../../../core/services/etablissement.service';
import {ParametreService} from '../../services/parametre.service';

type ParametreTab = 'etablissement' | 'annees' | 'niveaux' | 'cycles' | 'series';
type ReferenceType = 'cycle' | 'serie';

@Component({
  selector: 'app-parametres',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './parametres.page.html',
  styleUrls: ['./parametres.page.scss']
})
export class ParametresPage extends ModulePageBase<ParametreTab> {
  private readonly parametres = inject(ParametreService);
  readonly etablissementService = inject(EtablissementService);

  activeTab: ParametreTab = 'etablissement';
  readonly referenceTypes: ReferenceType[] = ['cycle', 'serie'];

  etablissement: Etablissement = this.emptyEtablissement();
  logoFile: File | null = null;
  years: any[] = [];
  yearForm = {annee_debut: new Date().getFullYear(), annee_fin: new Date().getFullYear() + 1, description: ''};
  cycles: any[] = [];
  series: any[] = [];
  referenceForms: Record<ReferenceType, any> = {
    cycle: this.emptyReference(),
    serie: this.emptyReference()
  };
  levels: any[] = [];
  levelForm = this.emptyLevel();
  levelClasses: any[] = [];
  levelClassesYear = '';
  selectedLevel: any = null;
  selectedClassIds = new Set<number>();

  readonly paliers = [
    {value: '', label: 'Aucun'},
    {value: '5e', label: 'Orientation de 5e'},
    {value: '3e', label: 'Orientation de 3e'},
    {value: 'terminale', label: 'Orientation de Terminale'}
  ];

  ngOnInit(): void {
    void this.loadAll();
  }

  get canEditEtablissement(): boolean {
    return this.hasAny(['etablissement.management', 'setting.management']);
  }

  get canManageYears(): boolean {
    return this.hasAny(['annee_scolaire.management', 'annee_scolaire.creer', 'setting.management']);
  }

  get canViewYears(): boolean {
    return this.canManageYears || this.hasAny(['annee_scolaire.consulter']);
  }

  get canManageStructure(): boolean {
    return this.hasAny(['niveau.management', 'cycle.management', 'serie.management', 'classe.management', 'setting.management']);
  }

  get visibleTabs(): ParametreTab[] {
    const tabs: ParametreTab[] = ['etablissement'];
    if (this.canViewYears) tabs.push('annees');
    if (this.canManageStructure) tabs.push('niveaux', 'cycles', 'series');
    return tabs;
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    const jobs: Promise<void>[] = [this.loadEtablissement()];
    if (this.canViewYears) jobs.push(this.loadYears());
    if (this.canManageStructure) jobs.push(this.loadReferences(), this.loadLevels());
    await Promise.all(jobs);
    this.isLoading = false;
    this.ensureVisibleTab('etablissement');
  }

  // ---------------------------------------------------------------- Établissement

  async saveEtablissement(): Promise<void> {
    await this.performSave(async () => {
      const response = await this.etablissementService.save(this.etablissement);
      this.etablissement = response.data;
      if (this.logoFile) {
        const logo = await this.etablissementService.uploadLogo(this.logoFile);
        this.etablissement.logo = logo.data.logo;
        this.logoFile = null;
      }
    }, 'Informations de l’établissement enregistrées. Elles seront utilisées dans les documents générés.');
  }

  setLogo(event: Event): void {
    this.logoFile = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (this.logoFile) {
      const reader = new FileReader();
      reader.onload = () => this.etablissement.logo = String(reader.result);
      reader.readAsDataURL(this.logoFile);
    }
  }

  // ---------------------------------------------------------------- Années scolaires

  async createYear(): Promise<void> {
    await this.performSave(async () => {
      await this.parametres.createYear({
        annee_debut: Number(this.yearForm.annee_debut),
        annee_fin: Number(this.yearForm.annee_fin),
        description: this.yearForm.description || null
      });
      this.yearForm = {annee_debut: Number(this.yearForm.annee_fin), annee_fin: Number(this.yearForm.annee_fin) + 1, description: ''};
      await this.loadYears();
    }, 'Année scolaire créée.');
  }

  async yearAction(year: any, action: 'ouvrir' | 'activer' | 'cloturer'): Promise<void> {
    const labels = {ouvrir: 'ouvrir', activer: 'définir comme active', cloturer: 'clôturer'};
    const confirmation = await Swal.fire({
      title: 'Année scolaire',
      text: `Voulez-vous ${labels[action]} l’année ${year.libelle} ?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Oui',
      cancelButtonText: 'Non'
    });
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      const response = await this.parametres.yearAction(year.id, action);
      await this.loadYears();
      this.successMessage = response.message;
    }, 'Opération effectuée.');
  }

  async prepareNextYear(): Promise<void> {
    await this.performSave(async () => {
      await this.parametres.prepareNextYear();
      await this.loadYears();
    }, 'La prochaine année scolaire a été préparée.');
  }

  async deleteYear(year: any): Promise<void> {
    const confirmation = await Swal.fire({
      title: 'Suppression',
      text: `Supprimer l’année ${year.libelle} ? Cette action est définitive.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Non'
    });
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      await this.parametres.deleteYear(year.id);
      await this.loadYears();
    }, 'Année scolaire supprimée.');
  }

  yearStatusTone(statut: string): string {
    return ({ouverte: 'success', preparee: 'info', cloturee: 'danger'} as Record<string, string>)[statut] ?? '';
  }

  yearStatusLabel(statut: string): string {
    return ({ouverte: 'Ouverte', preparee: 'Préparée', cloturee: 'Clôturée'} as Record<string, string>)[statut] ?? statut;
  }

  // ---------------------------------------------------------------- Cycles / séries

  editReference(type: ReferenceType, item: any): void {
    this.referenceForms[type] = {id: item.id, code: item.code, libelle: item.libelle, description: item.description ?? '', actif: item.actif !== false};
    this.clearFeedback();
  }

  resetReference(type: ReferenceType): void {
    this.referenceForms[type] = this.emptyReference();
  }

  async saveReference(type: ReferenceType): Promise<void> {
    const form = this.referenceForms[type];
    await this.performSave(async () => {
      await this.parametres.saveReference(type, {
        code: form.code,
        libelle: form.libelle,
        description: form.description || null,
        actif: !!form.actif
      }, form.id);
      this.resetReference(type);
      await this.loadReferences();
    }, type === 'cycle' ? 'Cycle enregistré.' : 'Série enregistrée.');
  }

  async deleteReference(type: ReferenceType, item: any): Promise<void> {
    const confirmation = await Swal.fire({
      title: 'Suppression',
      text: `Supprimer « ${item.libelle} » ?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Non'
    });
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      await this.parametres.deleteReference(type, item.id);
      await this.loadReferences();
    }, 'Suppression effectuée.');
  }

  // ---------------------------------------------------------------- Niveaux

  editLevel(level: any): void {
    this.levelForm = {
      id: level.id,
      code: level.code,
      libelle: level.libelle,
      ordre: level.ordre,
      cycle_id: level.cycle_id ?? '',
      palier_orientation: level.palier_orientation ?? '',
      actif: level.actif !== false
    };
  }

  resetLevel(): void {
    this.levelForm = this.emptyLevel();
  }

  async saveLevel(): Promise<void> {
    await this.performSave(async () => {
      await this.parametres.saveLevel({
        code: this.levelForm.code,
        libelle: this.levelForm.libelle,
        ordre: Number(this.levelForm.ordre),
        cycle_id: this.levelForm.cycle_id ? Number(this.levelForm.cycle_id) : null,
        palier_orientation: this.levelForm.palier_orientation || null,
        actif: !!this.levelForm.actif
      }, this.levelForm.id);
      this.resetLevel();
      await this.loadLevels();
    }, 'Niveau enregistré.');
  }

  async deleteLevel(level: any): Promise<void> {
    const confirmation = await Swal.fire({
      title: 'Suppression',
      text: `Supprimer le niveau « ${level.libelle} » ?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Non'
    });
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      await this.parametres.deleteLevel(level.id);
      if (this.selectedLevel?.id === level.id) this.selectedLevel = null;
      await this.loadLevels();
    }, 'Niveau supprimé.');
  }

  async openLevelClasses(level: any): Promise<void> {
    this.selectedLevel = level;
    await this.loadLevelClasses();
  }

  async loadLevelClasses(): Promise<void> {
    if (!this.selectedLevel) return;
    await this.load(async () => {
      this.levelClasses = (await this.parametres.levelClasses(this.levelClassesYear)).data;
      this.selectedClassIds = new Set(this.levelClasses
        .filter(classe => classe.niveau_id === this.selectedLevel.id)
        .map(classe => classe.id));
    });
  }

  toggleClass(classeId: number, checked: boolean): void {
    checked ? this.selectedClassIds.add(classeId) : this.selectedClassIds.delete(classeId);
  }

  async saveLevelClasses(): Promise<void> {
    if (!this.selectedLevel) return;
    await this.performSave(async () => {
      await this.parametres.assignLevelClasses(this.selectedLevel.id, [...this.selectedClassIds]);
      await Promise.all([this.loadLevels(), this.loadLevelClasses()]);
    }, `Classes rattachées au niveau ${this.selectedLevel.libelle}.`);
  }

  paliersLabel(value?: string | null): string {
    return this.paliers.find(palier => palier.value === (value ?? ''))?.label ?? '—';
  }

  // ---------------------------------------------------------------- Chargements

  private async loadEtablissement(): Promise<void> {
    await this.load(async () => {
      this.etablissement = {...this.emptyEtablissement(), ...(await this.etablissementService.get(true))};
    });
  }

  private async loadYears(): Promise<void> {
    await this.load(async () => { this.years = (await this.parametres.years()).data; });
  }

  private async loadReferences(): Promise<void> {
    await this.load(async () => {
      const [cycles, series] = await Promise.all([this.parametres.references('cycle'), this.parametres.references('serie')]);
      this.cycles = cycles.data;
      this.series = series.data;
    });
  }

  private async loadLevels(): Promise<void> {
    await this.load(async () => { this.levels = (await this.parametres.levels()).data; });
  }

  private emptyEtablissement(): Etablissement {
    return {
      nom: '', sigle: '', adresse: '', ville: '', pays: 'Gabon', telephone: '', email: '', site_web: '',
      directeur: '', devise: '', monnaie: 'FCFA', statut: 'prive_reconnu',
      informations_administratives: '', informations_contact: '', logo: null,
      mode_seuil_paiement: 'aucun', valeur_seuil_paiement: 0, expiration_session_minutes: 120
    };
  }

  private emptyReference(): any {
    return {id: undefined, code: '', libelle: '', description: '', actif: true};
  }

  private emptyLevel(): any {
    return {id: undefined, code: '', libelle: '', ordre: 1, cycle_id: '', palier_orientation: '', actif: true};
  }
}
