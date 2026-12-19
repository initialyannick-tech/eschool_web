import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class CahierTexteService {
  private readonly api = inject(ApiService);

  references() {
    return this.api.get('cahier-textes/references') as Promise<any>;
  }

  list(filters: Record<string, any>, page = 1) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined && value !== false) params.set(key, value === true ? '1' : String(value));
    });
    params.set('page', String(page));
    return this.api.get(`cahier-textes?${params.toString()}`) as Promise<any>;
  }

  save(data: any, id?: number) {
    return id ? this.api.put(`cahier-textes/${id}`, data) as Promise<any> : this.api.post('cahier-textes', data) as Promise<any>;
  }

  delete(id: number) {
    return this.api.delete(`cahier-textes/${id}`) as Promise<any>;
  }

  sign(id: number, commentaire: string) {
    return this.api.post(`cahier-textes/${id}/viser`, {commentaire}) as Promise<any>;
  }

  progress(anneeScolaireId: number | string, classeId?: number | string) {
    const query = classeId ? `&classe_id=${classeId}` : '';
    return this.api.get(`cahier-textes/avancement?annee_scolaire_id=${anneeScolaireId}${query}`) as Promise<any>;
  }
}
