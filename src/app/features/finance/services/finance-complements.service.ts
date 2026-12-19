import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

const query = (filters: Record<string, any>) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) params.set(key, String(value));
  });
  const text = params.toString();
  return text ? `?${text}` : '';
};

@Injectable({
  providedIn: 'root'
})
export class FinanceComplementsService {
  private readonly api = inject(ApiService);
  private readonly base = 'finance';

  // Situation financière
  situation(filters: Record<string, any>) {
    return this.api.get(`${this.base}/situation${query(filters)}`) as Promise<any>;
  }

  // Échéanciers
  invoices(search = '') {
    return this.api.get(`${this.base}/factures${query({recherche: search})}`) as Promise<any>;
  }

  schedule(factureId: number) {
    return this.api.get(`${this.base}/factures/${factureId}/echeancier`) as Promise<any>;
  }

  proposeSchedule(factureId: number, data: any) {
    return this.api.post(`${this.base}/factures/${factureId}/echeancier/proposer`, data) as Promise<any>;
  }

  saveSchedule(factureId: number, echeances: any[]) {
    return this.api.put(`${this.base}/factures/${factureId}/echeancier`, {echeances}) as Promise<any>;
  }

  instalments(filters: Record<string, any>) {
    return this.api.get(`${this.base}/echeances${query(filters)}`) as Promise<any>;
  }

  remind(echeanceId: number) {
    return this.api.post(`${this.base}/echeances/${echeanceId}/relancer`, {}) as Promise<any>;
  }

  // Bourses
  scholarshipReferences() {
    return this.api.get(`${this.base}/bourses/references`) as Promise<any>;
  }

  scholarships(anneeScolaireId?: string) {
    return this.api.get(`${this.base}/bourses${query({annee_scolaire_id: anneeScolaireId})}`) as Promise<any>;
  }

  saveScholarship(data: any, id?: number) {
    return id ? this.api.put(`${this.base}/bourses/${id}`, data) as Promise<any> : this.api.post(`${this.base}/bourses`, data) as Promise<any>;
  }

  beneficiaries(id: number) {
    return this.api.get(`${this.base}/bourses/${id}/beneficiaires`) as Promise<any>;
  }

  eligibles(id: number) {
    return this.api.get(`${this.base}/bourses/${id}/eligibles`) as Promise<any>;
  }

  propose(id: number, eleves: any[]) {
    return this.api.post(`${this.base}/bourses/${id}/beneficiaires`, {eleves}) as Promise<any>;
  }

  decide(beneficiaireId: number, data: any) {
    return this.api.post(`${this.base}/bourses/beneficiaires/${beneficiaireId}/decision`, data) as Promise<any>;
  }

  exportScholarship(id: number, format: 'csv' | 'excel') {
    return this.api.getBlob(`${this.base}/bourses/${id}/export?format=${format}`);
  }

  // Paie
  payrollReferences() {
    return this.api.get(`${this.base}/paie/references`) as Promise<any>;
  }

  vacations(filters: Record<string, any>) {
    return this.api.get(`${this.base}/vacations${query(filters)}`) as Promise<any>;
  }

  suggestedHours(personnelId: number | string, periode: string) {
    return this.api.get(`${this.base}/vacations/heures-suggerees${query({personnel_id: personnelId, periode})}`) as Promise<any>;
  }

  saveVacation(data: any, id?: number) {
    return id ? this.api.put(`${this.base}/vacations/${id}`, data) as Promise<any> : this.api.post(`${this.base}/vacations`, data) as Promise<any>;
  }

  deleteVacation(id: number) {
    return this.api.delete(`${this.base}/vacations/${id}`) as Promise<any>;
  }

  vacationAction(id: number, action: 'valider' | 'payer', data: any = {}) {
    return this.api.post(`${this.base}/vacations/${id}/${action}`, data) as Promise<any>;
  }

  salaries(filters: Record<string, any>) {
    return this.api.get(`${this.base}/salaires${query(filters)}`) as Promise<any>;
  }

  saveSalary(data: any, id?: number) {
    return id ? this.api.put(`${this.base}/salaires/${id}`, data) as Promise<any> : this.api.post(`${this.base}/salaires`, data) as Promise<any>;
  }

  generateSalaries(periode: string) {
    return this.api.post(`${this.base}/salaires/generer`, {periode}) as Promise<any>;
  }

  salaryAction(id: number, action: 'valider' | 'payer', data: any = {}) {
    return this.api.post(`${this.base}/salaires/${id}/${action}`, data) as Promise<any>;
  }
}
