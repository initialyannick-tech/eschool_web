import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {saveBlob} from '../../../../shared/utils/download';
import {OrientationService} from '../../services/orientation.service';

type OrientationTab = 'campagnes' | 'dossiers' | 'reorientations' | 'mes-dossiers';

@Component({
  selector: 'app-orientation',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './orientation.page.html',
  styleUrls: ['./orientation.page.scss']
})
export class OrientationPage extends ModulePageBase<OrientationTab> {
  private readonly service = inject(OrientationService);

  activeTab: OrientationTab = 'campagnes';
  references: any = {paliers: [], paliers_autorises: [], annees_scolaires: [], series: [], peut_valider: false};
  campaigns: any[] = [];
  campaignForm = this.emptyCampaign();
  selectedCampaign: any = null;
  dossiers: any[] = [];
  repartition: any[] = [];
  statusFilter = '';
  selected: any = null;
  choicesDraft: any[] = [];
  proposal = {proposition: '', avis_conseil: 'favorable', motivation_conseil: '', observations: ''};
  decision = {decision_finale: '', observations: ''};
  newFiliere = '';

  reorientations: any[] = [];
  students: any[] = [];
  reoForm = this.emptyReorientation();

  myDossiers: any[] = [];

  ngOnInit(): void {
    void this.loadAll();
  }

  get isStaff(): boolean {
    return this.hasAny(['orientation.management', 'orientation.5e', 'orientation.3e', 'orientation.terminale', 'orientation.valider', 'reorientation.management']);
  }

  get canReorient(): boolean {
    return this.hasAny(['reorientation.management', 'orientation.management']);
  }

  get canManageCampaigns(): boolean {
    return this.references.paliers_autorises.length > 0;
  }

  get visibleTabs(): OrientationTab[] {
    if (!this.isStaff) return ['mes-dossiers'];
    const tabs: OrientationTab[] = ['campagnes'];
    if (this.selectedCampaign) tabs.push('dossiers');
    if (this.canReorient || this.references.peut_valider) tabs.push('reorientations');
    return tabs;
  }

  get filieres(): string[] {
    const fromCampaign: string[] = this.selectedCampaign?.filieres ?? [];
    return fromCampaign.length ? fromCampaign : this.references.series.map((serie: any) => serie.libelle);
  }

  get filteredDossiers(): any[] {
    return this.dossiers.filter(item => !this.statusFilter || item.statut === this.statusFilter);
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    if (this.isStaff) {
      await this.load(async () => {
        this.references = (await this.service.references()).data;
        const active = this.references.annees_scolaires.find((year: any) => year.active);
        if (active && !this.campaignForm.annee_scolaire_id) this.campaignForm.annee_scolaire_id = String(active.id);
        if (!this.campaignForm.palier && this.references.paliers_autorises.length) this.campaignForm.palier = this.references.paliers_autorises[0];
      });
      await this.loadCampaigns();
      if (this.selectedCampaign) await this.openCampaign(this.selectedCampaign, false);
      if (this.canReorient || this.references.peut_valider) {
        await this.load(async () => {
          const [reorientations, students] = await Promise.all([this.service.reorientations(), this.canReorient ? this.service.students() : Promise.resolve({data: []})]);
          this.reorientations = reorientations.data;
          this.students = students.data ?? [];
        });
      }
    } else {
      await this.load(async () => { this.myDossiers = (await this.service.mine()).data; });
    }
    this.isLoading = false;
    this.ensureVisibleTab(this.isStaff ? 'campagnes' : 'mes-dossiers');
  }

  // ------------------------------------------------------------ Campagnes

  async loadCampaigns(): Promise<void> {
    await this.load(async () => { this.campaigns = (await this.service.campaigns()).data; });
  }

  editCampaign(campaign: any): void {
    this.campaignForm = {
      id: campaign.id, annee_scolaire_id: String(campaign.annee_scolaire_id), palier: campaign.palier, libelle: campaign.libelle,
      date_ouverture: campaign.date_ouverture ?? '', date_cloture: campaign.date_cloture ?? '', nombre_choix: campaign.nombre_choix,
      filieres: [...campaign.filieres], description: campaign.description ?? '', statut: campaign.statut
    };
  }

  resetCampaign(): void {
    this.campaignForm = this.emptyCampaign(this.campaignForm.annee_scolaire_id, this.campaignForm.palier);
  }

  addFiliere(): void {
    const value = this.newFiliere.trim();
    if (value && !this.campaignForm.filieres.includes(value)) this.campaignForm.filieres = [...this.campaignForm.filieres, value];
    this.newFiliere = '';
  }

  removeFiliere(value: string): void {
    this.campaignForm.filieres = this.campaignForm.filieres.filter((item: string) => item !== value);
  }

  async saveCampaign(): Promise<void> {
    const {id, ...payload} = this.campaignForm;
    const saved = await this.performSave(async () => {
      await this.service.saveCampaign(this.cleanPayload(payload, ['annee_scolaire_id', 'nombre_choix']), id);
      await this.loadCampaigns();
    }, id ? 'Campagne mise à jour.' : 'Campagne créée : initialisez-la pour créer les dossiers des élèves.');
    if (saved) this.resetCampaign();
  }

  async initialise(campaign: any): Promise<void> {
    await this.performSave(async () => {
      const response = await this.service.initialise(campaign.id);
      this.successMessage = response.message;
      await this.loadCampaigns();
      await this.openCampaign(this.campaigns.find(item => item.id === campaign.id) ?? campaign);
    }, 'Dossiers créés.');
  }

  async openCampaign(campaign: any, switchTab = true): Promise<void> {
    await this.load(async () => {
      const response = (await this.service.dossiers(campaign.id)).data;
      this.selectedCampaign = response.campagne;
      this.dossiers = response.orientations;
      this.repartition = response.repartition;
      if (this.selected) {
        const refreshed = this.dossiers.find(item => item.id === this.selected.id);
        refreshed ? this.select(refreshed) : this.selected = null;
      }
      if (switchTab) this.activeTab = 'dossiers';
    });
  }

  async exportCampaign(format: 'csv' | 'excel'): Promise<void> {
    await this.load(async () => {
      saveBlob(await this.service.exportCampaign(this.selectedCampaign.id, format), `orientation-${this.selectedCampaign.palier}.${format === 'excel' ? 'xls' : 'csv'}`);
    });
  }

  // ------------------------------------------------------------ Dossiers

  select(dossier: any): void {
    this.selected = dossier;
    this.choicesDraft = dossier.choix.length ? dossier.choix.map((item: any) => ({filiere: item.filiere, parcours: item.parcours ?? ''})) : [{filiere: '', parcours: ''}];
    this.proposal = {
      proposition: dossier.proposition ?? dossier.choix[0]?.filiere ?? '', avis_conseil: dossier.avis_conseil ?? 'favorable',
      motivation_conseil: dossier.motivation_conseil ?? '', observations: dossier.observations ?? ''
    };
    this.decision = {decision_finale: dossier.decision_finale ?? dossier.proposition ?? '', observations: dossier.observations ?? ''};
  }

  addChoice(): void {
    if (this.choicesDraft.length < (this.selectedCampaign?.nombre_choix ?? 3)) this.choicesDraft = [...this.choicesDraft, {filiere: '', parcours: ''}];
  }

  removeChoice(index: number): void {
    this.choicesDraft = this.choicesDraft.filter((_, i) => i !== index);
  }

  async saveChoices(target = this.selected, draft = this.choicesDraft): Promise<void> {
    await this.performSave(async () => {
      await this.service.saveChoices(target.id, draft.filter((item: any) => item.filiere));
      this.isStaff ? await this.openCampaign(this.selectedCampaign, false) : await this.loadAll();
    }, 'Choix enregistrés.');
  }

  async saveProposition(): Promise<void> {
    await this.performSave(async () => {
      await this.service.propose(this.selected.id, this.proposal);
      await this.openCampaign(this.selectedCampaign, false);
    }, 'Proposition du conseil enregistrée.');
  }

  async recordFamilyOpinion(dossier: any, avis: 'accepte' | 'conteste'): Promise<void> {
    let commentaire = '';
    if (avis === 'conteste') {
      const result = await Swal.fire({title: 'Contester la proposition', input: 'textarea', inputLabel: 'Motif / souhait de la famille', inputValidator: value => !value ? 'Le commentaire est obligatoire.' : null, showCancelButton: true, confirmButtonText: 'Enregistrer', cancelButtonText: 'Annuler'});
      if (!result.isConfirmed) return;
      commentaire = result.value;
    }
    await this.performSave(async () => {
      await this.service.familyOpinion(dossier.id, {avis_famille: avis, commentaire_famille: commentaire || null});
      this.isStaff ? await this.openCampaign(this.selectedCampaign, false) : await this.loadAll();
    }, 'Avis enregistré.');
  }

  async saveDecision(): Promise<void> {
    const confirmation = await Swal.fire({title: 'Décision finale', text: `Orienter ${this.selected.eleve} en « ${this.decision.decision_finale} » ? La famille sera notifiée.`, icon: 'question', showCancelButton: true, confirmButtonText: 'Confirmer', cancelButtonText: 'Annuler'});
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      await this.service.decide(this.selected.id, this.decision);
      await Promise.all([this.openCampaign(this.selectedCampaign, false), this.loadCampaigns()]);
    }, 'Décision finale enregistrée.');
  }

  statusLabel(statut: string): string {
    return ({en_attente: 'En attente', choix_saisis: 'Vœux saisis', proposee: 'Proposée', decidee: 'Décidée', preparation: 'Préparation', ouverte: 'Ouverte', cloturee: 'Clôturée'} as Record<string, string>)[statut] ?? statut;
  }

  statusTone(statut: string): string {
    return ({en_attente: '', choix_saisis: 'info', proposee: 'warning', decidee: 'success', preparation: 'info', ouverte: 'success', cloturee: 'danger'} as Record<string, string>)[statut] ?? '';
  }

  avisLabel(avis?: string | null): string {
    return ({favorable: 'Favorable', reserve: 'Réservé', defavorable: 'Défavorable', accepte: 'Acceptée', conteste: 'Contestée'} as Record<string, string>)[avis ?? ''] ?? '—';
  }

  // ------------------------------------------------------------ Réorientations

  async loadCurrentOrientation(): Promise<void> {
    if (!this.reoForm.eleve_id) return;
    await this.load(async () => {
      const current = (await this.service.currentOrientation(this.reoForm.eleve_id)).data;
      this.reoForm.orientation_id = current.orientation_id;
      this.reoForm.orientation_initiale = current.orientation_actuelle ?? '';
    });
  }

  async saveReorientation(): Promise<void> {
    const saved = await this.performSave(async () => {
      await this.service.saveReorientation(this.cleanPayload(this.reoForm, ['eleve_id', 'orientation_id']));
      this.reorientations = (await this.service.reorientations()).data;
    }, 'Réorientation enregistrée : elle doit être validée.');
    if (saved) this.reoForm = this.emptyReorientation();
  }

  async decideReorientation(item: any, decision: 'acceptee' | 'refusee'): Promise<void> {
    await this.performSave(async () => {
      await this.service.decideReorientation(item.id, {decision});
      this.reorientations = (await this.service.reorientations()).data;
    }, decision === 'acceptee' ? 'Réorientation acceptée.' : 'Réorientation refusée.');
  }

  decisionTone(decision: string): string {
    return ({acceptee: 'success', refusee: 'danger', en_attente: 'warning'} as Record<string, string>)[decision] ?? '';
  }

  // ------------------------------------------------------------ Espace famille

  myDraft: Record<number, any[]> = {};

  draftFor(dossier: any): any[] {
    if (!this.myDraft[dossier.id]) {
      this.myDraft[dossier.id] = dossier.choix.length ? dossier.choix.map((item: any) => ({filiere: item.filiere, parcours: item.parcours ?? ''}))
        : Array.from({length: dossier.campagne.nombre_choix}, () => ({filiere: '', parcours: ''}));
    }
    return this.myDraft[dossier.id];
  }

  private emptyCampaign(anneeId = '', palier = ''): any {
    return {id: undefined, annee_scolaire_id: anneeId, palier, libelle: '', date_ouverture: '', date_cloture: '', nombre_choix: 3, filieres: [] as string[], description: '', statut: 'preparation'};
  }

  private emptyReorientation(): any {
    return {eleve_id: '', orientation_id: null, orientation_initiale: '', nouvelle_orientation: '', motif: '', date_reorientation: this.today(), observations: ''};
  }
}
