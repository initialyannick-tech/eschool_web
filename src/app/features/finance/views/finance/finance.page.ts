import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {AuthService} from '../../../../core/services/auth.service';
import {FinanceService} from '../../services/finance.service';

type FinanceTab = 'tableau' | 'factures' | 'tarifs' | 'paiements' | 'depenses';

@Component({
  selector: 'app-finance',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './finance.page.html',
  styleUrls: ['./finance.page.scss']
})
export class FinancePage {
  private readonly finance = inject(FinanceService);
  private readonly auth = inject(AuthService);

  private readonly permissions = new Set<string>(this.auth.getPermissions());
  private enrollmentRequestId = 0;

  activeTab: FinanceTab = 'tableau';
  isLoading = true;
  isSaving = false;
  errorMessage = '';
  successMessage = '';
  searchText = '';

  dashboardData: any = null;
  lookups: any = { eleves: [], classes: [], cycles: [], series: [], annees_scolaires: [], types_frais: [], categories_depenses: [], modes_paiement: [] };
  feeTypes: any[] = [];
  tariffs: any[] = [];
  invoices: any[] = [];
  payments: any[] = [];
  expenseCategories: any[] = [];
  expenses: any[] = [];

  feeTypeForm = { libelle: '', description: '' };
  tariffForm = { type_frais_id: '', annee_scolaire_id: '', classe_id: '', cycle_id: '', serie_id: '', montant: '', actif: true };
  invoiceForm = { eleve_id: '', parent_id: '', annee_scolaire_id: '', date_facture: new Date().toISOString().slice(0, 10), date_echeance: '', observation: '' };
  invoiceLine = { tarif_id: '', quantite: 1 };
  invoiceLines: any[] = [];
  invoiceEnrollment: any = null;
  invoiceTariffs: any[] = [];
  paymentForm = { facture_id: '', montant: '', date_paiement: new Date().toISOString().slice(0, 10), mode_paiement: 'especes', reference: '', payeur: '' };
  expenseForm = { categorie_depense_id: '', beneficiaire: '', montant: '', date_depense: new Date().toISOString().slice(0, 10), mode_paiement: 'especes', motif: '' };
  expenseAttachment: File | null = null;
  newExpenseCategory = '';

  ngOnInit(): void {
    void this.loadAll();
  }

  get canViewDashboard(): boolean {
    return this.hasAny(['facture.management', 'facture.consulter', 'paiement.management', 'paiement.consulter', 'depense.management', 'depense.consulter']);
  }

  get canManageFees(): boolean {
    return this.hasPermission('frais_type.management');
  }

  get canManageTariffs(): boolean {
    return this.hasPermission('tarif.management');
  }

  get canViewInvoices(): boolean {
    return this.hasAny(['facture.management', 'facture.consulter']);
  }

  get canCreateInvoices(): boolean {
    return this.hasAny(['facture.management', 'facture.creer']);
  }

  get canCancelInvoices(): boolean {
    return this.hasAny(['facture.management', 'facture.annuler']);
  }

  get canViewPayments(): boolean {
    return this.hasAny(['paiement.management', 'paiement.consulter']);
  }

  get canCreatePayments(): boolean {
    return this.hasAny(['paiement.management', 'paiement.enregistrer']);
  }

  get canCancelPayments(): boolean {
    return this.hasAny(['paiement.management', 'paiement.annuler']);
  }

  get canViewExpenses(): boolean {
    return this.hasAny(['depense.management', 'depense.consulter']);
  }

  get canCreateExpenses(): boolean {
    return this.hasAny(['depense.management', 'depense.creer']);
  }

  get canCancelExpenses(): boolean {
    return this.hasAny(['depense.management', 'depense.supprimer']);
  }

  get canViewTariffs(): boolean {
    return this.canManageFees || this.canManageTariffs;
  }

  get visibleTabs(): FinanceTab[] {
    const tabs: FinanceTab[] = [];
    if (this.canViewDashboard) tabs.push('tableau');
    if (this.canViewInvoices) tabs.push('factures');
    if (this.canViewTariffs) tabs.push('tarifs');
    if (this.canViewPayments) tabs.push('paiements');
    if (this.canViewExpenses) tabs.push('depenses');
    return tabs;
  }

  selectTab(tab: FinanceTab): void {
    this.activeTab = tab;
    this.clearFeedback();
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    const jobs: Promise<void>[] = [];
    if (this.canViewDashboard) jobs.push(this.loadDashboard());
    if (this.canCreateInvoices || this.canCreatePayments || this.canCreateExpenses || this.canManageTariffs) {
      jobs.push(this.loadLookups());
    }
    if (this.canManageFees) jobs.push(this.loadFeeTypes());
    if (this.canManageTariffs || this.canCreateInvoices) jobs.push(this.loadTariffs());
    if (this.canViewInvoices) jobs.push(this.loadInvoices());
    if (this.canViewPayments) jobs.push(this.loadPayments());
    if (this.canViewExpenses) {
      jobs.push(this.loadExpenses());
      jobs.push(this.loadExpenseCategories());
    }
    await Promise.all(jobs);
    this.isLoading = false;
    if (!this.visibleTabs.includes(this.activeTab)) {
      this.activeTab = this.visibleTabs[0] ?? 'tableau';
    }
  }

  async saveFeeType(): Promise<void> {
    await this.performSave(async () => {
      await this.finance.saveFeeType(this.feeTypeForm);
      this.feeTypeForm = { libelle: '', description: '' };
      await this.loadFeeTypes();
      await this.loadLookups();
    }, 'Type de frais créé.');
  }

  async saveTariff(): Promise<void> {
    await this.performSave(async () => {
      await this.finance.saveTariff({
        ...this.tariffForm,
        type_frais_id: Number(this.tariffForm.type_frais_id),
        annee_scolaire_id: Number(this.tariffForm.annee_scolaire_id),
        classe_id: this.tariffForm.classe_id ? Number(this.tariffForm.classe_id) : null,
        cycle_id: this.tariffForm.cycle_id ? Number(this.tariffForm.cycle_id) : null,
        serie_id: this.tariffForm.serie_id ? Number(this.tariffForm.serie_id) : null,
        montant: Number(this.tariffForm.montant)
      });
      this.tariffForm = { type_frais_id: '', annee_scolaire_id: '', classe_id: '', cycle_id: '', serie_id: '', montant: '', actif: true };
      await this.loadTariffs();
    }, 'Tarif enregistré.');
  }

  addInvoiceLine(): void {
    const tariff = this.tariffs.find(item => item.id === Number(this.invoiceLine.tarif_id));
    if (!tariff || !this.invoiceLine.quantite || this.invoiceLine.quantite < 1) {
      this.errorMessage = 'Sélectionnez un tarif et une quantité valide.';
      return;
    }
    if (this.invoiceLines.some(line => line.tarif_id === tariff.id)) {
      this.errorMessage = 'Ce tarif figure déjà sur la facture.';
      return;
    }
    this.invoiceLines = [...this.invoiceLines, {
      tarif_id: tariff.id,
      libelle: tariff.type_frais?.libelle,
      montant: Number(tariff.montant),
      quantite: Number(this.invoiceLine.quantite)
    }];
    this.invoiceLine = { tarif_id: '', quantite: 1 };
    this.clearFeedback();
  }

  removeInvoiceLine(index: number): void {
    this.invoiceLines = this.invoiceLines.filter((_, lineIndex) => lineIndex !== index);
  }

  get invoiceTotal(): number {
    return this.invoiceLines.reduce((sum, line) => sum + line.montant * line.quantite, 0);
  }

  get applicableTariffs(): any[] {
    return this.invoiceTariffs;
  }

  async onInvoiceContextChanged(): Promise<void> {
    const requestId = ++this.enrollmentRequestId;
    this.invoiceEnrollment = null;
    this.invoiceTariffs = [];
    this.invoiceLines = [];
    this.invoiceLine = { tarif_id: '', quantite: 1 };
    if (!this.invoiceForm.eleve_id || !this.invoiceForm.annee_scolaire_id) return;

    try {
      const response = await this.finance.studentEnrollment(
        Number(this.invoiceForm.eleve_id),
        Number(this.invoiceForm.annee_scolaire_id)
      );
      if (requestId !== this.enrollmentRequestId) return;
      this.invoiceEnrollment = response.data.inscription;
      this.invoiceTariffs = response.data.tarifs ?? [];
      if (!this.invoiceEnrollment) {
        this.errorMessage = 'Cet élève n’est pas inscrit dans une classe pour l’année scolaire sélectionnée.';
      } else {
        this.clearFeedback();
      }
    } catch (error) {
      if (requestId === this.enrollmentRequestId) this.showError(error);
    }
  }

  async saveInvoice(): Promise<void> {
    if (!this.invoiceEnrollment) {
      this.errorMessage = 'Inscrivez d’abord cet élève dans une classe pour l’année scolaire sélectionnée.';
      return;
    }
    if (!this.invoiceLines.length) {
      this.errorMessage = 'Ajoutez au moins une ligne de facturation.';
      return;
    }
    await this.performSave(async () => {
      await this.finance.createInvoice({
        ...this.invoiceForm,
        eleve_id: Number(this.invoiceForm.eleve_id),
        annee_scolaire_id: Number(this.invoiceForm.annee_scolaire_id),
        parent_id: this.invoiceForm.parent_id ? Number(this.invoiceForm.parent_id) : null,
        date_echeance: this.invoiceForm.date_echeance || null,
        lignes: this.invoiceLines.map(line => ({ tarif_id: line.tarif_id, quantite: line.quantite }))
      });
      this.invoiceLines = [];
      this.invoiceEnrollment = null;
      this.invoiceForm = { eleve_id: '', parent_id: '', annee_scolaire_id: '', date_facture: new Date().toISOString().slice(0, 10), date_echeance: '', observation: '' };
      await Promise.all([this.loadInvoices(), this.loadDashboard()]);
    }, 'Facture créée.');
  }

  async savePayment(): Promise<void> {
    await this.performSave(async () => {
      await this.finance.createPayment({
        ...this.paymentForm,
        facture_id: Number(this.paymentForm.facture_id),
        montant: Number(this.paymentForm.montant)
      });
      this.paymentForm = { facture_id: '', montant: '', date_paiement: new Date().toISOString().slice(0, 10), mode_paiement: 'especes', reference: '', payeur: '' };
      await Promise.all([this.loadPayments(), this.loadInvoices(), this.loadDashboard()]);
    }, 'Paiement enregistré. Le reçu est disponible dans la liste des paiements.');
  }

  async saveExpense(): Promise<void> {
    await this.performSave(async () => {
      const data = new FormData();
      data.append('categorie_depense_id', this.expenseForm.categorie_depense_id);
      data.append('beneficiaire', this.expenseForm.beneficiaire);
      data.append('montant', this.expenseForm.montant);
      data.append('date_depense', this.expenseForm.date_depense);
      data.append('mode_paiement', this.expenseForm.mode_paiement);
      data.append('motif', this.expenseForm.motif);
      if (this.expenseAttachment) data.append('justificatif', this.expenseAttachment);
      await this.finance.createExpense(data);
      this.expenseForm = { categorie_depense_id: '', beneficiaire: '', montant: '', date_depense: new Date().toISOString().slice(0, 10), mode_paiement: 'especes', motif: '' };
      this.expenseAttachment = null;
      await Promise.all([this.loadExpenses(), this.loadDashboard()]);
    }, 'Dépense enregistrée.');
  }

  async createExpenseCategory(): Promise<void> {
    if (!this.newExpenseCategory.trim()) return;
    await this.performSave(async () => {
      await this.finance.createExpenseCategory({ libelle: this.newExpenseCategory.trim() });
      this.newExpenseCategory = '';
      await Promise.all([this.loadExpenseCategories(), this.loadLookups()]);
    }, 'Catégorie créée.');
  }

  async cancelInvoice(invoice: any): Promise<void> {
    if (!confirm(`Annuler la facture ${invoice.numero} ?`)) return;
    await this.performSave(async () => {
      await this.finance.cancelInvoice(invoice.id);
      await Promise.all([this.loadInvoices(), this.loadDashboard()]);
    }, 'Facture annulée.');
  }

  async cancelPayment(payment: any): Promise<void> {
    if (!confirm(`Annuler le paiement ${payment.numero} ? Le solde sera recalculé.`)) return;
    await this.performSave(async () => {
      await this.finance.cancelPayment(payment.id);
      await Promise.all([this.loadPayments(), this.loadInvoices(), this.loadDashboard()]);
    }, 'Paiement annulé et facture recalculée.');
  }

  async cancelExpense(expense: any): Promise<void> {
    if (!confirm(`Annuler la dépense ${expense.numero} ?`)) return;
    await this.performSave(async () => {
      await this.finance.cancelExpense(expense.id);
      await Promise.all([this.loadExpenses(), this.loadDashboard()]);
    }, 'Dépense annulée.');
  }

  async printReceipt(payment: any): Promise<void> {
    const windowRef = window.open('', '_blank');
    if (!windowRef) {
      this.errorMessage = 'Autorisez les fenêtres contextuelles pour imprimer le reçu.';
      return;
    }
    try {
      const response = await this.finance.receipt(payment.id);
      const receipt = response.data;
      const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
      }[char] as string));
      windowRef.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Reçu ${escape(receipt.numero)}</title>
        <style>body{font:15px Arial,sans-serif;color:#17252d;margin:40px}.receipt{max-width:700px;margin:auto;border:1px solid #dce5e1;padding:32px;border-top:5px solid #087354}h1{color:#07543f;margin:0}header{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding-bottom:18px}.row{display:flex;justify-content:space-between;padding:11px 0;border-bottom:1px solid #eee}.amount{font-size:22px;font-weight:bold;color:#07543f}.print{margin-top:24px;padding:10px 18px;background:#07543f;color:white;border:0;border-radius:6px}@media print{.print{display:none}body{margin:0}}</style></head>
        <body><main class="receipt"><header><div><h1>${escape(receipt.etablissement)}</h1><p>Reçu de paiement</p></div><strong>${escape(receipt.numero)}</strong></header>
        <div class="row"><span>Élève</span><strong>${escape(`${receipt.eleve?.prenom ?? ''} ${receipt.eleve?.nom ?? ''}`)}</strong></div>
        <div class="row"><span>Matricule</span><strong>${escape(receipt.eleve?.matricule)}</strong></div>
        <div class="row"><span>Payeur</span><strong>${escape(receipt.payeur)}</strong></div>
        <div class="row"><span>Facture</span><strong>${escape(receipt.numero_facture)}</strong></div>
        <div class="row"><span>Montant reçu</span><strong class="amount">${this.formatMoney(receipt.montant)} FCFA</strong></div>
        <div class="row"><span>Reste à payer après paiement</span><strong>${this.formatMoney(receipt.montant_restant)} FCFA</strong></div>
        <div class="row"><span>Mode de paiement</span><strong>${escape(this.modeLabel(receipt.mode_paiement))}</strong></div>
        <div class="row"><span>Date</span><strong>${escape(receipt.date)}</strong></div>
        <div class="row"><span>Référence</span><strong>${escape(receipt.reference || '—')}</strong></div>
        <p style="margin-top:40px">Signature et cachet : __________________________________</p>
        <button class="print" onclick="window.print()">Imprimer / Enregistrer en PDF</button></main></body></html>`);
      windowRef.document.close();
    } catch (error) {
      windowRef.close();
      this.showError(error);
    }
  }

  async downloadJustificatif(expense: any): Promise<void> {
    if (!expense.justificatif_url) return;
    try {
      const blob = await this.finance.download(expense.justificatif_url);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = expense.justificatif_nom || 'justificatif';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      this.showError(error);
    }
  }

  setExpenseAttachment(event: Event): void {
    this.expenseAttachment = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  formatMoney(value: number | string | null | undefined): string {
    return new Intl.NumberFormat('fr-FR').format(Number(value ?? 0));
  }

  modeLabel(value: string): string {
    const labels: Record<string, string> = {
      especes: 'Espèces',
      cheque: 'Chèque',
      virement: 'Virement bancaire',
      mobile_money: 'Mobile money',
      carte: 'Carte bancaire'
    };
    return labels[value] ?? value;
  }

  statusLabel(value: string): string {
    const labels: Record<string, string> = {
      impayee: 'Impayée',
      partiellement_payee: 'Partiellement payée',
      reglee: 'Réglée',
      annulee: 'Annulée',
      valide: 'Validé',
      annule: 'Annulé'
    };
    return labels[value] ?? value;
  }

  async searchInvoices(): Promise<void> {
    await this.loadInvoices();
  }

  private async loadDashboard(): Promise<void> {
    await this.load(async () => { this.dashboardData = (await this.finance.dashboard()).data; });
  }

  private async loadLookups(): Promise<void> {
    await this.load(async () => { this.lookups = (await this.finance.lookups()).data; });
  }

  private async loadFeeTypes(): Promise<void> {
    await this.load(async () => { this.feeTypes = (await this.finance.feeTypes()).data; });
  }

  private async loadTariffs(): Promise<void> {
    await this.load(async () => { this.tariffs = (await this.finance.tariffs()).data.data; });
  }

  private async loadInvoices(): Promise<void> {
    await this.load(async () => { this.invoices = (await this.finance.invoices(this.searchText)).data; });
  }

  private async loadPayments(): Promise<void> {
    await this.load(async () => { this.payments = (await this.finance.payments()).data; });
  }

  private async loadExpenseCategories(): Promise<void> {
    await this.load(async () => { this.expenseCategories = (await this.finance.expenseCategories()).data; });
  }

  private async loadExpenses(): Promise<void> {
    await this.load(async () => { this.expenses = (await this.finance.expenses()).data; });
  }

  private async load(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.showError(error);
    }
  }

  private async performSave(action: () => Promise<void>, success: string): Promise<void> {
    this.clearFeedback();
    this.isSaving = true;
    try {
      await action();
      this.successMessage = success;
    } catch (error) {
      this.showError(error);
    } finally {
      this.isSaving = false;
    }
  }

  private hasPermission(permission: string): boolean {
    return this.permissions.has(permission);
  }

  private hasAny(permissions: string[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }

  private clearFeedback(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private showError(error: any): void {
    const validationErrors = error?.error?.errors;
    const firstValidationError = validationErrors ? Object.values(validationErrors).flat()[0] : null;
    this.errorMessage = String(firstValidationError || error?.error?.message || 'Une erreur est survenue.');
  }
}
