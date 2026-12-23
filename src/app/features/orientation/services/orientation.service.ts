import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class OrientationService {
  private readonly api = inject(ApiService);
  private readonly base = 'orientation';

  references() {
    return this.api.get(`${this.base}/references`) as Promise<any>;
  }

  campaigns(anneeScolaireId?: string) {
    return this.api.get(`${this.base}/campagnes${anneeScolaireId ? '?annee_scolaire_id=' + anneeScolaireId : ''}`) as Promise<any>;
  }

  saveCampaign(data: any, id?: number) {
    return id ? this.api.put(`${this.base}/campagnes/${id}`, data) as Promise<any> : this.api.post(`${this.base}/campagnes`, data) as Promise<any>;
  }

  initialise(id: number) {
    return this.api.post(`${this.base}/campagnes/${id}/initialiser`, {}) as Promise<any>;
  }

  dossiers(campagneId: number) {
    return this.api.get(`${this.base}/campagnes/${campagneId}/orientations`) as Promise<any>;
  }

  exportCampaign(campagneId: number, format: 'csv' | 'excel') {
    return this.api.getBlob(`${this.base}/campagnes/${campagneId}/export?format=${format}`);
  }

  saveChoices(id: number, choix: any[]) {
    return this.api.put(`${this.base}/dossiers/${id}/choix`, {choix}) as Promise<any>;
  }

  propose(id: number, data: any) {
    return this.api.put(`${this.base}/dossiers/${id}/proposition`, data) as Promise<any>;
  }

  familyOpinion(id: number, data: any) {
    return this.api.put(`${this.base}/dossiers/${id}/avis-famille`, data) as Promise<any>;
  }

  decide(id: number, data: any) {
    return this.api.post(`${this.base}/dossiers/${id}/decision`, data) as Promise<any>;
  }

  mine() {
    return this.api.get(`${this.base}/mes-orientations`) as Promise<any>;
  }

  reorientations() {
    return this.api.get(`${this.base}/reorientations`) as Promise<any>;
  }

  currentOrientation(eleveId: number | string) {
    return this.api.get(`${this.base}/reorientations/eleves/${eleveId}/actuelle`) as Promise<any>;
  }

  saveReorientation(data: any) {
    return this.api.post(`${this.base}/reorientations`, data) as Promise<any>;
  }

  decideReorientation(id: number, data: any) {
    return this.api.post(`${this.base}/reorientations/${id}/decision`, data) as Promise<any>;
  }

  students() {
    return this.api.get('eleves/liste') as Promise<any>;
  }
}
