import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {saveBlob} from '../../../../shared/utils/download';
import {DocumentPrintService} from '../../../../core/services/document-print.service';
import {FinanceComplementsService} from '../../services/finance-complements.service';

type ComplementTab = 'situation' | 'echeanciers' | 'bourses' | 'vacations' | 'salaires';

@Component({
  selector: 'app-finance-complements',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './finance-complements.page.html',
  styleUrls: ['./finance-complements.page.scss']
})
export class FinanceComplementsPage extends ModulePageBase<ComplementTab> {
  private readonly service = inject(FinanceComplementsService);
  private readonly printer = inject(DocumentPrintService);

  activeTab: ComplementTab = 'situation';

  // Situation financière
  situationFilters = {periode: 'mois', date: this.today(), date_debut: '', date_fin: ''};
  situation: any = null;
  readonly recetteLabels: Record<string, string> = {inscriptions: 'Inscriptions', scolarite: 'Scolarité', examens: 'Examens', autres: 'Autres recettes'};
  readonly depenseLabels: Record<string, string> = {salaires: 'Salaires', vacations: 'Vacations', fournitures: 'Fournitures', fonctionnement: 'Fonctionnement', autres: 'Autres dépenses'};

  // Échéanciers
  invoiceSearch = '';
  invoices: any[] = [];
  schedule: any = null;
  scheduleDraft: any[] = [];
  splitForm = {nombre: 3, premiere_date: this.today(), intervalle_mois: 1};
  instalmentFilter = {statut: 'en_retard', jusqua: ''};
  instalments: any[] = [];
  instalmentSummary: any = {};

  // Bourses
  scholarshipRefs: any = {annees_scolaires: [], niveaux: [], classes: [], droits: {}};
  scholarships: any[] = [];
  scholarshipYear = '';
  scholarshipForm = this.emptyScholarship();
  selectedScholarship: any = null;
  beneficiaries: any[] = [];
  eligibles: any[] = [];
  selectedEligibles = new Set<number>();

  // Paie
  payrollRefs: any = {personnels: [], matieres: [], classes: [], annees_scolaires: [], modes_paiement: [], droits: {}};
  periode = new Date().toISOString().slice(0, 7);
  vacations: any[] = [];
  vacationSummary: any = {};
  vacationForm = this.emptyVacation();
  suggestions: any[] = [];
  salaries: any[] = [];
  salarySummary: any = {};
  salaryForm = this.emptySalary();

  ngOnInit(): void {
    void this.loadAll();
  }

  get canSituation(): boolean {
    return this.hasAny(['facture.management', 'paiement.management', 'paiement.consulter', 'depense.management', 'depense.consulter', 'statistique.financiere']);
  }

  get canSchedules(): boolean {
    return this.hasAny(['echeancier.management', 'echeancier.creer', 'facture.management', 'facture.consulter']);
  }

  get canEditSchedules(): boolean {
    return this.hasAny(['echeancier.management', 'echeancier.creer', 'echeancier.modifier', 'facture.management']);
  }

  get canScholarships(): boolean {
    return this.hasAny(['bourse.management', 'bourse.criteres', 'bourse.eligibilite', 'bourse.valider', 'bourse.beneficiaires']);
  }

  get canVacations(): boolean {
    return this.hasAny(['vacation.management', 'vacation.consulter', 'vacation.creer', 'vacation.valider']);
  }

  get canSalaries(): boolean {
    return this.hasAny(['salaire.management', 'salaire.consulter', 'salaire.valider']);
  }

  get visibleTabs(): ComplementTab[] {
    const tabs: ComplementTab[] = [];
    if (this.canSituation) tabs.push('situation');
    if (this.canSchedules) tabs.push('echeanciers');
    if (this.canScholarships) tabs.push('bourses');
    if (this.canVacations) tabs.push('vacations');
    if (this.canSalaries) tabs.push('salaires');
    return tabs;
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    const jobs: Promise<void>[] = [];
    if (this.canSituation) jobs.push(this.loadSituation());
    if (this.canSchedules) jobs.push(this.loadInstalments(), this.searchInvoices());
    if (this.canScholarships) {
      jobs.push(this.load(async () => {
        this.scholarshipRefs = (await this.service.scholarshipReferences()).data;
        const active = this.scholarshipRefs.annees_scolaires.find((year: any) => year.active);
        if (active) {
          this.scholarshipYear ||= String(active.id);
          this.scholarshipForm.annee_scolaire_id ||= String(active.id);
        }
        await this.loadScholarships();
      }));
    }
    if (this.canVacations || this.canSalaries) {
      jobs.push(this.load(async () => {
        this.payrollRefs = (await this.service.payrollReferences()).data;
        const active = this.payrollRefs.annees_scolaires.find((year: any) => year.active);
        if (active) this.vacationForm.annee_scolaire_id ||= String(active.id);
        await this.loadPayroll();
      }));
    }
    await Promise.all(jobs);
    this.isLoading = false;
    this.ensureVisibleTab('situation');
  }

  // ------------------------------------------------------------ Situation

  async loadSituation(): Promise<void> {
    await this.load(async () => { this.situation = (await this.service.situation(this.situationFilters)).data; });
  }

  get situationMax(): number {
    if (!this.situation) return 1;
    return Math.max(1, ...this.situation.evolution.map((point: any) => Math.max(point.recettes, point.depenses)));
  }

  share(value: number, total: number): number {
    return total > 0 ? Math.round(value * 1000 / total) / 10 : 0;
  }

  objectKeys(value: Record<string, any> | null | undefined): string[] {
    return value ? Object.keys(value) : [];
  }

  // ------------------------------------------------------------ Échéanciers

  async searchInvoices(): Promise<void> {
    await this.load(async () => { this.invoices = (await this.service.invoices(this.invoiceSearch)).data; });
  }

  async openSchedule(invoice: any): Promise<void> {
    await this.load(async () => {
      this.schedule = (await this.service.schedule(invoice.id)).data;
      this.scheduleDraft = this.schedule.echeances.map((item: any) => ({libelle: item.libelle, date_echeance: item.date_echeance, montant: item.montant}));
    });
  }

  async proposeSplit(): Promise<void> {
    if (!this.schedule) return;
    await this.load(async () => { this.scheduleDraft = (await this.service.proposeSchedule(this.schedule.id, this.splitForm)).data; });
  }

  addDraftLine(): void {
    this.scheduleDraft = [...this.scheduleDraft, {libelle: `Échéance ${this.scheduleDraft.length + 1}`, date_echeance: this.today(), montant: 0}];
  }

  removeDraftLine(index: number): void {
    this.scheduleDraft = this.scheduleDraft.filter((_, i) => i !== index);
  }

  get draftTotal(): number {
    return this.scheduleDraft.reduce((sum, line) => sum + Number(line.montant || 0), 0);
  }

  async saveSchedule(): Promise<void> {
    await this.performSave(async () => {
      const response = await this.service.saveSchedule(this.schedule.id, this.scheduleDraft.map(line => ({...line, montant: Number(line.montant)})));
      this.schedule = response.data;
      await this.loadInstalments();
    }, 'Échéancier enregistré.');
  }

  async loadInstalments(): Promise<void> {
    await this.load(async () => {
      const response = await this.service.instalments(this.instalmentFilter);
      this.instalments = response.data;
      this.instalmentSummary = response.resume ?? {};
    });
  }

  async remind(item: any): Promise<void> {
    await this.performSave(async () => {
      const response = await this.service.remind(item.id);
      this.successMessage = response.message;
      await this.loadInstalments();
    }, 'Relance envoyée.');
  }

  instalmentTone(statut: string): string {
    return ({payee: 'success', partiellement_payee: 'warning', a_venir: 'info', en_retard: 'danger', annulee: ''} as Record<string, string>)[statut] ?? '';
  }

  instalmentLabel(statut: string): string {
    return ({payee: 'Payée', partiellement_payee: 'Partielle', a_venir: 'À venir', en_retard: 'En retard', annulee: 'Annulée'} as Record<string, string>)[statut] ?? statut;
  }

  // ------------------------------------------------------------ Bourses

  async loadScholarships(): Promise<void> {
    await this.load(async () => { this.scholarships = (await this.service.scholarships(this.scholarshipYear)).data; });
  }

  editScholarship(bourse: any): void {
    this.scholarshipForm = {
      id: bourse.id, annee_scolaire_id: String(bourse.annee_scolaire_id), libelle: bourse.libelle, description: bourse.description ?? '',
      type_avantage: bourse.type_avantage, valeur: bourse.valeur, nombre_places: bourse.nombre_places ?? '', statut: bourse.statut,
      moyenne_min: bourse.criteres?.moyenne_min ?? '', niveau_ids: bourse.criteres?.niveau_ids ?? [], classe_ids: bourse.criteres?.classe_ids ?? [],
      sexe: bourse.criteres?.sexe ?? '', criteres_sociaux: bourse.criteres?.criteres_sociaux ?? '', autres: bourse.criteres?.autres ?? ''
    };
  }

  resetScholarship(): void {
    this.scholarshipForm = this.emptyScholarship(this.scholarshipForm.annee_scolaire_id);
  }

  toggleCriteria(list: 'niveau_ids' | 'classe_ids', id: number, checked: boolean): void {
    const current: number[] = this.scholarshipForm[list];
    this.scholarshipForm[list] = checked ? [...current, id] : current.filter(item => item !== id);
  }

  async saveScholarship(): Promise<void> {
    const form = this.scholarshipForm;
    const payload = {
      annee_scolaire_id: Number(form.annee_scolaire_id), libelle: form.libelle, description: form.description || null,
      type_avantage: form.type_avantage, valeur: Number(form.valeur), nombre_places: form.nombre_places ? Number(form.nombre_places) : null,
      statut: form.statut,
      criteres: {
        moyenne_min: form.moyenne_min !== '' ? Number(form.moyenne_min) : null,
        niveau_ids: form.niveau_ids, classe_ids: form.classe_ids, sexe: form.sexe || null,
        criteres_sociaux: form.criteres_sociaux || null, autres: form.autres || null
      }
    };
    const saved = await this.performSave(async () => {
      await this.service.saveScholarship(payload, form.id);
      await this.loadScholarships();
    }, form.id ? 'Bourse modifiée.' : 'Bourse créée.');
    if (saved) this.resetScholarship();
  }

  async openScholarship(bourse: any): Promise<void> {
    this.selectedScholarship = bourse;
    this.eligibles = [];
    this.selectedEligibles.clear();
    await this.load(async () => { this.beneficiaries = (await this.service.beneficiaries(bourse.id)).data; });
  }

  async findEligibles(): Promise<void> {
    await this.load(async () => {
      this.eligibles = (await this.service.eligibles(this.selectedScholarship.id)).data;
      this.selectedEligibles = new Set(this.eligibles.map(item => item.eleve_id));
    });
  }

  toggleEligible(id: number, checked: boolean): void {
    checked ? this.selectedEligibles.add(id) : this.selectedEligibles.delete(id);
  }

  async proposeEligibles(): Promise<void> {
    await this.performSave(async () => {
      this.beneficiaries = (await this.service.propose(this.selectedScholarship.id, [...this.selectedEligibles].map(eleve_id => ({eleve_id})))).data;
      this.eligibles = [];
      this.selectedEligibles.clear();
      await this.loadScholarships();
    }, 'Élèves proposés : ils doivent maintenant être validés.');
  }

  async decide(beneficiaire: any, decision: 'valide' | 'rejete'): Promise<void> {
    let motif = '';
    if (decision === 'rejete') {
      const result = await Swal.fire({title: 'Rejeter la proposition', input: 'text', inputLabel: 'Motif', inputValidator: value => !value ? 'Le motif est obligatoire.' : null, showCancelButton: true, confirmButtonText: 'Rejeter', cancelButtonText: 'Annuler'});
      if (!result.isConfirmed) return;
      motif = result.value;
    }
    await this.performSave(async () => {
      this.beneficiaries = (await this.service.decide(beneficiaire.id, {decision, motif})).data;
      await this.loadScholarships();
    }, 'Décision enregistrée.');
  }

  async exportScholarship(format: 'csv' | 'excel'): Promise<void> {
    await this.load(async () => {
      const blob = await this.service.exportScholarship(this.selectedScholarship.id, format);
      saveBlob(blob, `boursiers-${this.selectedScholarship.id}.${format === 'excel' ? 'xls' : 'csv'}`);
    });
  }

  advantageLabel(bourse: any): string {
    return bourse.type_avantage === 'pourcentage' ? `${bourse.valeur} % des frais` : `${this.formatMoney(bourse.valeur)} FCFA`;
  }

  // ------------------------------------------------------------ Paie

  async loadPayroll(): Promise<void> {
    const jobs: Promise<void>[] = [];
    if (this.canVacations) {
      jobs.push(this.load(async () => {
        const response = await this.service.vacations({periode: this.periode});
        this.vacations = response.data;
        this.vacationSummary = response.resume;
      }));
    }
    if (this.canSalaries) {
      jobs.push(this.load(async () => {
        const response = await this.service.salaries({periode: this.periode});
        this.salaries = response.data;
        this.salarySummary = response.resume;
      }));
    }
    await Promise.all(jobs);
  }

  async loadSuggestions(): Promise<void> {
    this.suggestions = [];
    if (!this.vacationForm.personnel_id) return;
    await this.load(async () => { this.suggestions = (await this.service.suggestedHours(this.vacationForm.personnel_id, this.vacationForm.periode)).data; });
  }

  applySuggestion(item: any): void {
    this.vacationForm.classe_id = String(item.classe_id);
    this.vacationForm.matiere_id = String(item.matiere_id);
    this.vacationForm.nombre_heures = item.heures;
    if (item.annee_scolaire_id) this.vacationForm.annee_scolaire_id = String(item.annee_scolaire_id);
  }

  editVacation(vacation: any): void {
    this.vacationForm = {
      id: vacation.id, personnel_id: String(vacation.personnel_id), annee_scolaire_id: String(vacation.annee_scolaire_id),
      matiere_id: vacation.matiere_id ? String(vacation.matiere_id) : '', classe_id: vacation.classe_id ? String(vacation.classe_id) : '',
      periode: vacation.periode, nombre_heures: vacation.nombre_heures, taux_horaire: vacation.taux_horaire, observation: vacation.observation ?? ''
    };
  }

  resetVacation(): void {
    this.vacationForm = {...this.emptyVacation(), annee_scolaire_id: this.vacationForm.annee_scolaire_id};
    this.suggestions = [];
  }

  get vacationAmount(): number {
    return Math.round(Number(this.vacationForm.nombre_heures || 0) * Number(this.vacationForm.taux_horaire || 0));
  }

  async saveVacation(): Promise<void> {
    const {id, ...payload} = this.vacationForm;
    const saved = await this.performSave(async () => {
      await this.service.saveVacation(this.cleanPayload(payload, ['personnel_id', 'annee_scolaire_id', 'matiere_id', 'classe_id', 'nombre_heures', 'taux_horaire']), id);
      await this.loadPayroll();
    }, id ? 'Vacation modifiée.' : 'Vacation enregistrée.');
    if (saved) this.resetVacation();
  }

  async deleteVacation(vacation: any): Promise<void> {
    const confirmation = await Swal.fire({title: 'Supprimer la vacation', text: `${vacation.personnel} — ${vacation.periode}`, icon: 'warning', showCancelButton: true, confirmButtonText: 'Oui', cancelButtonText: 'Non'});
    if (!confirmation.isConfirmed) return;
    await this.performSave(async () => {
      await this.service.deleteVacation(vacation.id);
      await this.loadPayroll();
    }, 'Vacation supprimée.');
  }

  async validateVacation(vacation: any): Promise<void> {
    await this.performSave(async () => {
      await this.service.vacationAction(vacation.id, 'valider');
      await this.loadPayroll();
    }, 'Vacation validée.');
  }

  async payVacation(vacation: any): Promise<void> {
    const data = await this.askPayment(`Payer ${this.formatMoney(vacation.montant)} FCFA à ${vacation.personnel}`);
    if (!data) return;
    await this.performSave(async () => {
      await this.service.vacationAction(vacation.id, 'payer', data);
      await this.loadPayroll();
    }, 'Vacation payée : la dépense a été enregistrée.');
  }

  editSalary(fiche: any): void {
    this.salaryForm = {
      id: fiche.id, personnel_id: String(fiche.personnel_id), periode: fiche.periode, salaire_base: fiche.salaire_base,
      primes: fiche.primes.map((item: any) => ({...item})), retenues: fiche.retenues.map((item: any) => ({...item}))
    };
  }

  resetSalary(): void {
    this.salaryForm = this.emptySalary();
  }

  prefillSalary(): void {
    const last = this.salaries.find(fiche => String(fiche.personnel_id) === String(this.salaryForm.personnel_id));
    if (last && !this.salaryForm.id) {
      this.salaryForm.salaire_base = last.salaire_base;
      this.salaryForm.primes = last.primes.map((item: any) => ({...item}));
      this.salaryForm.retenues = last.retenues.map((item: any) => ({...item}));
    }
  }

  addLine(list: 'primes' | 'retenues'): void {
    this.salaryForm[list] = [...this.salaryForm[list], {libelle: '', montant: 0}];
  }

  removeLine(list: 'primes' | 'retenues', index: number): void {
    this.salaryForm[list] = this.salaryForm[list].filter((_: any, i: number) => i !== index);
  }

  get salaryNet(): number {
    const sum = (items: any[]) => items.reduce((total, item) => total + Number(item.montant || 0), 0);
    return Number(this.salaryForm.salaire_base || 0) + sum(this.salaryForm.primes) - sum(this.salaryForm.retenues);
  }

  async saveSalary(): Promise<void> {
    const {id, ...form} = this.salaryForm;
    const payload = {
      personnel_id: Number(form.personnel_id), periode: form.periode, salaire_base: Number(form.salaire_base),
      primes: form.primes.filter((item: any) => item.libelle).map((item: any) => ({libelle: item.libelle, montant: Number(item.montant)})),
      retenues: form.retenues.filter((item: any) => item.libelle).map((item: any) => ({libelle: item.libelle, montant: Number(item.montant)}))
    };
    const saved = await this.performSave(async () => {
      await this.service.saveSalary(payload, id);
      await this.loadPayroll();
    }, id ? 'Fiche de salaire modifiée.' : 'Fiche de salaire créée.');
    if (saved) this.resetSalary();
  }

  async generateSalaries(): Promise<void> {
    await this.performSave(async () => {
      const response = await this.service.generateSalaries(this.periode);
      this.successMessage = response.message;
      await this.loadPayroll();
    }, 'Fiches préparées.');
  }

  async validateSalary(fiche: any): Promise<void> {
    await this.performSave(async () => {
      await this.service.salaryAction(fiche.id, 'valider');
      await this.loadPayroll();
    }, 'Fiche validée.');
  }

  async paySalary(fiche: any): Promise<void> {
    const data = await this.askPayment(`Payer ${this.formatMoney(fiche.salaire_net)} FCFA à ${fiche.personnel}`);
    if (!data) return;
    await this.performSave(async () => {
      await this.service.salaryAction(fiche.id, 'payer', data);
      await this.loadPayroll();
    }, 'Salaire payé : la dépense a été enregistrée.');
  }

  async printPayslip(fiche: any): Promise<void> {
    try {
      await this.printer.print(() => {
        const e = (value: unknown) => this.printer.escape(value);
        const line = (label: string, amount: number, sign = '') => `<tr><td>${e(label)}</td><td class="num">${sign}${e(this.formatMoney(amount))}</td></tr>`;
        return {
          titre: 'Bulletin de paie',
          sousTitre: `Période ${fiche.periode}`,
          reference: `PAIE-${fiche.periode}-${fiche.id}`,
          corps: `<div class="row"><span>Salarié</span><strong>${e(fiche.personnel)}</strong></div>
            <div class="row"><span>Matricule</span><strong>${e(fiche.matricule || '—')}</strong></div>
            <div class="row"><span>Fonction / statut</span><strong>${e(fiche.fonction || '—')} · ${e(fiche.statut_personnel || '—')}</strong></div>
            <table><thead><tr><th>Élément</th><th class="num">Montant (FCFA)</th></tr></thead><tbody>
            ${line('Salaire de base', fiche.salaire_base)}
            ${fiche.primes.map((item: any) => line('Prime : ' + item.libelle, item.montant, '+ ')).join('')}
            ${fiche.retenues.map((item: any) => line('Retenue : ' + item.libelle, item.montant, '− ')).join('')}
            <tr><th>Salaire net</th><th class="num">${e(this.formatMoney(fiche.salaire_net))}</th></tr></tbody></table>
            <p class="muted">${fiche.date_paiement ? 'Payé le ' + e(fiche.date_paiement) + ' (' + e(fiche.mode_paiement) + ')' : 'Non payé'}</p>`,
          signature: true
        };
      });
    } catch (error) {
      this.showError(error);
    }
  }

  statusTone(statut: string): string {
    return ({saisie: 'info', brouillon: 'info', validee: 'warning', payee: 'success', propose: 'info', valide: 'success', rejete: 'danger', ouverte: 'success', cloturee: ''} as Record<string, string>)[statut] ?? '';
  }

  statusLabel(statut: string): string {
    return ({saisie: 'Saisie', brouillon: 'Brouillon', validee: 'Validée', payee: 'Payée', propose: 'Proposé', valide: 'Validé', rejete: 'Rejeté', ouverte: 'Ouverte', cloturee: 'Clôturée'} as Record<string, string>)[statut] ?? statut;
  }

  modeLabel(value: string): string {
    return ({especes: 'Espèces', cheque: 'Chèque', virement: 'Virement bancaire', mobile_money: 'Mobile money', carte: 'Carte bancaire'} as Record<string, string>)[value] ?? value;
  }

  private async askPayment(title: string): Promise<any | null> {
    const options = this.payrollRefs.modes_paiement.map((mode: string) => `<option value="${mode}">${this.modeLabel(mode)}</option>`).join('');
    const result = await Swal.fire({
      title,
      html: `<label style="display:block;text-align:left;font-size:13px">Date<input id="pay-date" type="date" class="swal2-input" value="${this.today()}"></label>
        <label style="display:block;text-align:left;font-size:13px">Mode<select id="pay-mode" class="swal2-select">${options}</select></label>
        <label style="display:block;text-align:left;font-size:13px">Référence<input id="pay-ref" class="swal2-input" placeholder="Facultative"></label>`,
      showCancelButton: true,
      confirmButtonText: 'Payer',
      cancelButtonText: 'Annuler',
      preConfirm: () => ({
        date_paiement: (document.getElementById('pay-date') as HTMLInputElement).value,
        mode_paiement: (document.getElementById('pay-mode') as HTMLSelectElement).value,
        reference: (document.getElementById('pay-ref') as HTMLInputElement).value || null
      })
    });
    return result.isConfirmed ? result.value : null;
  }

  private emptyScholarship(anneeId = ''): any {
    return {
      id: undefined, annee_scolaire_id: anneeId, libelle: '', description: '', type_avantage: 'montant', valeur: '', nombre_places: '', statut: 'ouverte',
      moyenne_min: '', niveau_ids: [] as number[], classe_ids: [] as number[], sexe: '', criteres_sociaux: '', autres: ''
    };
  }

  private emptyVacation(): any {
    return {id: undefined, personnel_id: '', annee_scolaire_id: '', matiere_id: '', classe_id: '', periode: new Date().toISOString().slice(0, 7), nombre_heures: '', taux_horaire: '', observation: ''};
  }

  private emptySalary(): any {
    return {id: undefined, personnel_id: '', periode: new Date().toISOString().slice(0, 7), salaire_base: '', primes: [] as any[], retenues: [] as any[]};
  }
}
