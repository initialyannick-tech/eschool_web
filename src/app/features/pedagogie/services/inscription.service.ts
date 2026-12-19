import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class InscriptionService {
  private readonly api = inject(ApiService);

  references() {
    return this.api.get('preinscriptions/references') as Promise<any>;
  }

  list(filters: Record<string, any>, page = 1) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) params.set(key, String(value));
    });
    params.set('page', String(page));
    return this.api.get(`preinscriptions?${params.toString()}`) as Promise<any>;
  }

  create(data: any) {
    return this.api.post('preinscriptions', data) as Promise<any>;
  }

  update(id: number, data: any) {
    return this.api.put(`preinscriptions/${id}`, data) as Promise<any>;
  }

  transition(id: number, etape: 'deposer' | 'verifier' | 'valider' | 'rejeter' | 'confirmer', data: any = {}) {
    return this.api.post(`preinscriptions/${id}/${etape}`, data) as Promise<any>;
  }

  assign(id: number, data: any) {
    return this.api.post(`preinscriptions/${id}/affecter`, data) as Promise<any>;
  }

  students() {
    return this.api.get('eleves/liste') as Promise<any>;
  }

  parents() {
    return this.api.get('parents/liste') as Promise<any>;
  }

  reEnrollmentCandidates(classeSourceId: number | string, anneeCibleId: number | string) {
    return this.api.get(`reinscriptions/candidats?classe_source_id=${classeSourceId}&annee_cible_id=${anneeCibleId}`) as Promise<any>;
  }

  reEnroll(data: any) {
    return this.api.post('reinscriptions', data) as Promise<any>;
  }

  allClasses() {
    return this.api.get('classe/liste') as Promise<any>;
  }

  allYears() {
    return this.api.get('anneeScolaire/liste') as Promise<any>;
  }
}
