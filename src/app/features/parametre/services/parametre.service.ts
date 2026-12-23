import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class ParametreService {
  private readonly api = inject(ApiService);

  // Années scolaires
  years() {
    return this.api.get('anneeScolaire/liste') as Promise<any>;
  }

  createYear(data: any) {
    return this.api.post('anneeScolaire', data) as Promise<any>;
  }

  updateYear(id: number, data: any) {
    return this.api.put(`anneeScolaire/${id}`, data) as Promise<any>;
  }

  yearAction(id: number, action: 'ouvrir' | 'activer' | 'cloturer') {
    return this.api.post(`anneeScolaire/${id}/${action}`, {}) as Promise<any>;
  }

  prepareNextYear() {
    return this.api.post('anneeScolaire/preparer-suivante', {}) as Promise<any>;
  }

  deleteYear(id: number) {
    return this.api.delete(`anneeScolaire/${id}`) as Promise<any>;
  }

  // Cycles et séries
  references(type: 'cycle' | 'serie') {
    return this.api.get(`${type}/liste`) as Promise<any>;
  }

  saveReference(type: 'cycle' | 'serie', data: any, id?: number) {
    return id
      ? this.api.put(`${type}/${id}`, data) as Promise<any>
      : this.api.post(type, data) as Promise<any>;
  }

  deleteReference(type: 'cycle' | 'serie', id: number) {
    return this.api.delete(`${type}/${id}`) as Promise<any>;
  }

  // Niveaux
  levels() {
    return this.api.get('niveaux') as Promise<any>;
  }

  saveLevel(data: any, id?: number) {
    return id
      ? this.api.put(`niveaux/${id}`, data) as Promise<any>
      : this.api.post('niveaux', data) as Promise<any>;
  }

  deleteLevel(id: number) {
    return this.api.delete(`niveaux/${id}`) as Promise<any>;
  }

  levelClasses(anneeScolaireId?: number | string) {
    const query = anneeScolaireId ? `?annee_scolaire_id=${anneeScolaireId}` : '';
    return this.api.get(`niveaux/classes${query}`) as Promise<any>;
  }

  assignLevelClasses(id: number, classeIds: number[]) {
    return this.api.put(`niveaux/${id}/classes`, {classe_ids: classeIds}) as Promise<any>;
  }
}
