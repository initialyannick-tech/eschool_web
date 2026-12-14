import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class FinanceService {
  private readonly api = inject(ApiService);
  private readonly baseUrl = 'finance';

  dashboard() {
    return this.api.get(`${this.baseUrl}/tableau-de-bord`) as Promise<any>;
  }

  lookups() {
    return this.api.get(`${this.baseUrl}/donnees-reference`) as Promise<any>;
  }

  feeTypes() {
    return this.api.get(`${this.baseUrl}/types-frais`) as Promise<any>;
  }

  saveFeeType(data: any, id?: number) {
    return id
      ? this.api.put(`${this.baseUrl}/types-frais/${id}`, data) as Promise<any>
      : this.api.post(`${this.baseUrl}/types-frais`, data) as Promise<any>;
  }

  tariffs() {
    return this.api.get(`${this.baseUrl}/tarifs`) as Promise<any>;
  }

  studentEnrollment(eleveId: number, anneeScolaireId: number) {
    return this.api.get(`${this.baseUrl}/eleves/${eleveId}/inscription?annee_scolaire_id=${anneeScolaireId}`) as Promise<any>;
  }

  saveTariff(data: any, id?: number) {
    return id
      ? this.api.put(`${this.baseUrl}/tarifs/${id}`, data) as Promise<any>
      : this.api.post(`${this.baseUrl}/tarifs`, data) as Promise<any>;
  }

  invoices(search = '') {
    const query = search ? `?recherche=${encodeURIComponent(search)}` : '';
    return this.api.get(`${this.baseUrl}/factures${query}`) as Promise<any>;
  }

  invoice(id: number) {
    return this.api.get(`${this.baseUrl}/factures/${id}`) as Promise<any>;
  }

  createInvoice(data: any) {
    return this.api.post(`${this.baseUrl}/factures`, data) as Promise<any>;
  }

  cancelInvoice(id: number) {
    return this.api.patch(`${this.baseUrl}/factures/${id}/annuler`) as Promise<any>;
  }

  payments() {
    return this.api.get(`${this.baseUrl}/paiements`) as Promise<any>;
  }

  createPayment(data: any) {
    return this.api.post(`${this.baseUrl}/paiements`, data) as Promise<any>;
  }

  cancelPayment(id: number) {
    return this.api.patch(`${this.baseUrl}/paiements/${id}/annuler`) as Promise<any>;
  }

  receipt(id: number) {
    return this.api.get(`${this.baseUrl}/paiements/${id}/recu`) as Promise<any>;
  }

  expenseCategories() {
    return this.api.get(`${this.baseUrl}/categories-depenses`) as Promise<any>;
  }

  createExpenseCategory(data: any) {
    return this.api.post(`${this.baseUrl}/categories-depenses`, data) as Promise<any>;
  }

  expenses() {
    return this.api.get(`${this.baseUrl}/depenses`) as Promise<any>;
  }

  createExpense(data: FormData) {
    return this.api.postFormData(`${this.baseUrl}/depenses`, data) as Promise<any>;
  }

  cancelExpense(id: number) {
    return this.api.delete(`${this.baseUrl}/depenses/${id}`) as Promise<any>;
  }

  download(url: string) {
    return this.api.getBlob(url.replace(/^.*\/api\//, ''));
  }
}
