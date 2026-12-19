import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {InscriptionService} from '../../services/inscription.service';
import {DocumentScolaireService} from '../../services/document-scolaire.service';
import {DossierScolaireService} from '../../services/dossier-scolaire.service';

type InscriptionTab = 'dossiers' | 'nouvelle' | 'reinscriptions' | 'cartes';

@Component({
  selector: 'app-inscriptions',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, RouterLink],
  templateUrl: './inscriptions.page.html',
  styleUrls: ['./inscriptions.page.scss']
})
export class InscriptionsPage extends ModulePageBase<InscriptionTab> {
  private readonly service = inject(InscriptionService);
  private readonly documents = inject(DocumentScolaireService);
  private readonly dossierService = inject(DossierScolaireService);

  activeTab: InscriptionTab = 'dossiers';

  references: any = {annees_scolaires: [], classes: [], niveaux: [], pieces: [], statuts: []};
  dossiers: any[] = [];
  compteurs: Record<string, number> = {};
  meta = {current_page: 1, last_page: 1, total: 0};
  filters = {annee_scolaire_id: '', statut: '', recherche: ''};
  selected: any = null;
  piecesDraft: Record<string, boolean> = {};
  assignment = {classe_id: '', date_inscription: this.today(), generer_facture: true};

  students: any[] = [];
  parents: any[] = [];
  form = this.emptyForm();

  allClasses: any[] = [];
  allYears: any[] = [];
  reEnroll = {classe_source_id: '', annee_cible_id: '', classe_cible_id: '', statut: 'affectee', generer_facture: false, date_inscription: this.today()};
  candidates: any[] = [];
  candidateSource: any = null;
  selectedCandidates = new Set<number>();
  reEnrollResults: any[] = [];
  cardsClassId = '';

  readonly statusSteps = [
    {value: 'preinscrite', label: 'Préinscrits', icon: 'bi-pencil-square'},
    {value: 'dossier_depose', label: 'Dossiers déposés', icon: 'bi-folder-check'},
    {value: 'verifiee', label: 'Vérifiés', icon: 'bi-clipboard-check'},
    {value: 'validee', label: 'Validés', icon: 'bi-patch-check'},
    {value: 'affectee', label: 'Affectés', icon: 'bi-door-open'},
    {value: 'rejetee', label: 'Rejetés', icon: 'bi-x-octagon'}
  ];

  ngOnInit(): void {
    void this.loadAll();
  }

  get canView(): boolean {
    return this.hasAny(['preinscription.management', 'preinscription.consulter', 'inscription.management', 'inscription.consulter']);
  }

  get canCreate(): boolean {
    return this.hasAny(['preinscription.management', 'preinscription.creer', 'inscription.management']);
  }

  get canEdit(): boolean {
    return this.hasAny(['preinscription.management', 'preinscription.creer', 'preinscription.modifier', 'inscription.management']);
  }

  get canValidate(): boolean {
    return this.hasAny(['preinscription.management', 'preinscription.valider', 'inscription.valider']);
  }

  get canReject(): boolean {
    return this.hasAny(['preinscription.management', 'preinscription.rejeter']);
  }

  get canAssign(): boolean {
    return this.hasAny(['inscription.management', 'inscription.creer', 'classe.affecter_eleve']);
  }

  get canConfirm(): boolean {
    return this.hasAny(['inscription.management', 'inscription.valider', 'preinscription.valider']);
  }

  get canReEnroll(): boolean {
    return this.hasAny(['reinscription.management', 'reinscription.creer', 'inscription.management']);
  }

  get canPrintCards(): boolean {
    return this.hasAny(['carte_scolaire.management', 'carte_scolaire.generer', 'dossier_scolaire.management', 'inscription.management']);
  }

  get visibleTabs(): InscriptionTab[] {
    const tabs: InscriptionTab[] = [];
    if (this.canView) tabs.push('dossiers');
    if (this.canCreate) tabs.push('nouvelle');
    if (this.canReEnroll) tabs.push('reinscriptions');
    if (this.canPrintCards) tabs.push('cartes');
    return tabs;
  }

  async printClassCards(): Promise<void> {
    if (!this.cardsClassId) return;
    await this.performSave(async () => {
      const cards = (await this.dossierService.classCards(this.cardsClassId)).data;
      if (!cards.length) {
        throw {error: {message: 'Aucun élève inscrit dans cette classe.'}};
      }
      await this.documents.printCards(cards);
    }, 'Cartes scolaires générées.');
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    const jobs: Promise<void>[] = [];
    if (this.canView || this.canCreate) {
      jobs.push(this.load(async () => {
        this.references = (await this.service.references()).data;
        const active = this.references.annees_scolaires.find((year: any) => year.active) ?? this.references.annees_scolaires[0];
        if (active && !this.filters.annee_scolaire_id) this.filters.annee_scolaire_id = String(active.id);
        if (active && !this.form.annee_scolaire_id) this.form.annee_scolaire_id = String(active.id);
      }));
    }
    if (this.canCreate) {
      jobs.push(this.load(async () => {
        const [students, parents] = await Promise.all([this.service.students(), this.service.parents()]);
        this.students = students.data ?? [];
        this.parents = parents.data ?? [];
      }));
    }
    if (this.canReEnroll || this.canPrintCards) {
      jobs.push(this.load(async () => {
        const [classes, years] = await Promise.all([this.service.allClasses(), this.service.allYears()]);
        this.allClasses = classes.data ?? [];
        this.allYears = years.data ?? [];
      }));
    }
    await Promise.all(jobs);
    if (this.canView) await this.loadDossiers(1);
    this.isLoading = false;
    this.ensureVisibleTab('dossiers');
  }

  // ------------------------------------------------------------- Dossiers

  async loadDossiers(page = 1): Promise<void> {
    await this.load(async () => {
      const response = await this.service.list(this.filters, page);
      this.dossiers = response.data;
      this.compteurs = response.compteurs ?? {};
      this.meta = response.meta;
      if (this.selected) {
        this.selected = this.dossiers.find(item => item.id === this.selected.id) ?? this.selected;
      }
    });
  }

  filterStatus(statut: string): void {
    this.filters.statut = this.filters.statut === statut ? '' : statut;
    void this.loadDossiers(1);
  }

  select(dossier: any): void {
    this.selected = dossier;
    this.piecesDraft = {...dossier.pieces};
    this.assignment = {
      classe_id: dossier.classe_souhaitee_id ? String(dossier.classe_souhaitee_id) : '',
      date_inscription: this.today(),
      generer_facture: true
    };
    this.clearFeedback();
  }

  classesForYear(yearId: number | string): any[] {
    return this.references.classes.filter((classe: any) => String(classe.annee_scolaire_id) === String(yearId));
  }

  async savePieces(): Promise<void> {
    if (!this.selected) return;
    await this.performSave(async () => {
      const response = await this.service.update(this.selected.id, {pieces: this.piecesDraft});
      this.replaceSelected(response.data);
    }, 'Pièces du dossier mises à jour.');
  }

  async transition(etape: 'deposer' | 'verifier' | 'valider' | 'confirmer'): Promise<void> {
    if (!this.selected) return;
    await this.performSave(async () => {
      const response = await this.service.transition(this.selected.id, etape, {pieces: this.piecesDraft});
      this.replaceSelected(response.data);
      this.successMessage = response.message;
    }, 'Dossier mis à jour.');
    await this.loadDossiers(this.meta.current_page);
  }

  async reject(): Promise<void> {
    if (!this.selected) return;
    const result = await Swal.fire({
      title: 'Rejeter la préinscription',
      input: 'textarea',
      inputLabel: 'Motif du rejet (communiqué à la famille)',
      inputValidator: value => !value?.trim() ? 'Le motif est obligatoire.' : null,
      showCancelButton: true,
      confirmButtonText: 'Rejeter',
      cancelButtonText: 'Annuler'
    });
    if (!result.isConfirmed) return;
    await this.performSave(async () => {
      const response = await this.service.transition(this.selected.id, 'rejeter', {motif: result.value});
      this.replaceSelected(response.data);
    }, 'Préinscription rejetée.');
    await this.loadDossiers(this.meta.current_page);
  }

  async assign(): Promise<void> {
    if (!this.selected || !this.assignment.classe_id) return;
    await this.performSave(async () => {
      const response = await this.service.assign(this.selected.id, {
        classe_id: Number(this.assignment.classe_id),
        date_inscription: this.assignment.date_inscription,
        generer_facture: this.assignment.generer_facture
      });
      this.replaceSelected(response.data);
      this.successMessage = response.message;
    }, 'Élève affecté.');
    await this.loadDossiers(this.meta.current_page);
  }

  async printAttestation(dossier: any, type: 'preinscription' | 'inscription'): Promise<void> {
    try {
      await this.documents.print(type, {
        eleve: dossier.eleve,
        annee_scolaire: dossier.annee_scolaire,
        classe: dossier.inscription?.classe,
        classe_souhaitee: dossier.classe_souhaitee,
        numero: type === 'inscription' ? dossier.inscription?.numero : dossier.numero,
        date_inscription: dossier.inscription?.date_inscription
      });
    } catch (error) {
      this.showError(error);
    }
  }

  statusLabel(statut: string): string {
    return ({
      preinscrite: 'Préinscrite', dossier_depose: 'Dossier déposé', verifiee: 'Vérifiée', validee: 'Validée',
      rejetee: 'Rejetée', affectee: 'Affectée', affectee_inscription: 'Affectée', confirmee: 'Confirmée'
    } as Record<string, string>)[statut] ?? statut;
  }

  statusTone(statut: string): string {
    return ({
      preinscrite: 'info', dossier_depose: 'warning', verifiee: 'warning', validee: 'success',
      rejetee: 'danger', affectee: 'success', confirmee: 'success'
    } as Record<string, string>)[statut] ?? '';
  }

  pieceLabel(code: string): string {
    return this.references.pieces.find((piece: any) => piece.code === code)?.libelle ?? code;
  }

  // ------------------------------------------------------------- Nouvelle préinscription

  async createPreinscription(): Promise<void> {
    const payload: any = {
      annee_scolaire_id: Number(this.form.annee_scolaire_id),
      classe_souhaitee_id: this.form.classe_souhaitee_id ? Number(this.form.classe_souhaitee_id) : null,
      niveau_souhaite_id: this.form.niveau_souhaite_id ? Number(this.form.niveau_souhaite_id) : null,
      etablissement_origine: this.form.etablissement_origine || null,
      observation: this.form.observation || null,
      pieces: this.form.pieces
    };
    if (this.form.mode_eleve === 'existant') {
      payload.eleve_id = Number(this.form.eleve_id);
    } else {
      payload.eleve = this.cleanPayload(this.form.eleve);
      if (this.form.mode_parent === 'existant' && this.form.parent_id) {
        payload.parent = {id: Number(this.form.parent_id), relation: this.form.parent.relation, responsable_principal: true, responsable_financier: this.form.parent.responsable_financier};
      } else if (this.form.mode_parent === 'nouveau') {
        payload.parent = {...this.cleanPayload(this.form.parent), responsable_principal: true};
      }
    }
    const saved = await this.performSave(async () => {
      const response = await this.service.create(payload);
      this.successMessage = response.message;
      this.form = this.emptyForm(this.form.annee_scolaire_id);
      this.selected = response.data;
      this.piecesDraft = {...response.data.pieces};
    }, 'Préinscription enregistrée.');
    if (saved) {
      await Promise.all([this.loadDossiers(1), this.load(async () => { this.students = (await this.service.students()).data ?? []; })]);
      this.activeTab = 'dossiers';
    }
  }

  get canSubmitForm(): boolean {
    if (!this.form.annee_scolaire_id) return false;
    if (this.form.mode_eleve === 'existant') return !!this.form.eleve_id;
    const eleve = this.form.eleve;
    const eleveOk = !!(eleve.nom && eleve.prenom && eleve.sexe && eleve.date_naissance && eleve.lieu_naissance);
    if (this.form.mode_parent === 'nouveau') {
      return eleveOk && !!(this.form.parent.nom && this.form.parent.prenom && this.form.parent.telephone);
    }
    if (this.form.mode_parent === 'existant') return eleveOk && !!this.form.parent_id;
    return eleveOk;
  }

  // ------------------------------------------------------------- Réinscriptions

  get sourceClasses(): any[] {
    return this.allClasses.filter(classe => String(classe.annee_scolaire_id) !== String(this.reEnroll.annee_cible_id));
  }

  get targetClasses(): any[] {
    return this.allClasses.filter(classe => String(classe.annee_scolaire_id) === String(this.reEnroll.annee_cible_id));
  }

  yearLabel(id: number | string): string {
    return this.allYears.find(year => String(year.id) === String(id))?.libelle ?? '';
  }

  async loadCandidates(): Promise<void> {
    this.candidates = [];
    this.selectedCandidates.clear();
    this.reEnrollResults = [];
    if (!this.reEnroll.classe_source_id || !this.reEnroll.annee_cible_id) return;
    await this.load(async () => {
      const response = await this.service.reEnrollmentCandidates(this.reEnroll.classe_source_id, this.reEnroll.annee_cible_id);
      this.candidateSource = response.data.classe_source;
      this.candidates = response.data.eleves;
      this.candidates.filter(item => item.eligible && item.decision !== 'redouble').forEach(item => this.selectedCandidates.add(item.eleve_id));
    });
  }

  toggleCandidate(id: number, checked: boolean): void {
    checked ? this.selectedCandidates.add(id) : this.selectedCandidates.delete(id);
  }

  toggleAllCandidates(checked: boolean): void {
    this.candidates.filter(item => item.eligible).forEach(item => checked ? this.selectedCandidates.add(item.eleve_id) : this.selectedCandidates.delete(item.eleve_id));
  }

  async submitReEnrollment(): Promise<void> {
    if (!this.selectedCandidates.size || !this.reEnroll.classe_cible_id) return;
    await this.performSave(async () => {
      try {
        const response = await this.service.reEnroll({
          annee_cible_id: Number(this.reEnroll.annee_cible_id),
          classe_cible_id: Number(this.reEnroll.classe_cible_id),
          eleve_ids: [...this.selectedCandidates],
          statut: this.reEnroll.statut,
          date_inscription: this.reEnroll.date_inscription,
          generer_facture: this.reEnroll.generer_facture
        });
        this.reEnrollResults = response.data;
        this.successMessage = response.message;
      } catch (error: any) {
        this.reEnrollResults = error?.error?.data ?? [];
        throw error;
      }
      await this.loadCandidates();
    }, 'Réinscriptions enregistrées.');
  }

  decisionLabel(decision?: string | null): string {
    return ({admis: 'Admis', redouble: 'Redouble', passage_conditionnel: 'Passage conditionnel', a_suivre: 'À suivre'} as Record<string, string>)[decision ?? ''] ?? '—';
  }

  // ------------------------------------------------------------- Utilitaires

  private replaceSelected(dossier: any): void {
    this.selected = dossier;
    this.piecesDraft = {...dossier.pieces};
    this.dossiers = this.dossiers.map(item => item.id === dossier.id ? dossier : item);
  }

  private emptyForm(anneeId: string = ''): any {
    return {
      mode_eleve: 'nouveau',
      eleve_id: '',
      annee_scolaire_id: anneeId,
      classe_souhaitee_id: '',
      niveau_souhaite_id: '',
      etablissement_origine: '',
      observation: '',
      pieces: {} as Record<string, boolean>,
      eleve: {nom: '', prenom: '', sexe: '', date_naissance: '', lieu_naissance: '', nationalite: 'Gabonaise', adresse: '', telephone: '', email: '', situation_particuliere: ''},
      mode_parent: 'nouveau',
      parent_id: '',
      parent: {nom: '', prenom: '', telephone: '', email: '', profession: '', adresse: '', relation: 'pere', responsable_financier: true}
    };
  }
}
