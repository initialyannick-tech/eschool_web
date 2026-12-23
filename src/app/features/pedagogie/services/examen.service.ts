import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class ExamenService {
  private readonly api = inject(ApiService);

  references() {
    return this.api.get('examens/references') as Promise<any>;
  }

  list(anneeScolaireId?: number | string) {
    return this.api.get(`examens${anneeScolaireId ? '?annee_scolaire_id=' + anneeScolaireId : ''}`) as Promise<any>;
  }

  show(id: number) {
    return this.api.get(`examens/${id}`) as Promise<any>;
  }

  save(data: any, id?: number) {
    return id ? this.api.put(`examens/${id}`, data) as Promise<any> : this.api.post('examens', data) as Promise<any>;
  }

  delete(id: number) {
    return this.api.delete(`examens/${id}`) as Promise<any>;
  }

  saveEpreuve(examenId: number, data: any, id?: number) {
    return id ? this.api.put(`examens/epreuves/${id}`, data) as Promise<any> : this.api.post(`examens/${examenId}/epreuves`, data) as Promise<any>;
  }

  deleteEpreuve(id: number) {
    return this.api.delete(`examens/epreuves/${id}`) as Promise<any>;
  }

  setSurveillants(epreuveId: number, userIds: number[]) {
    return this.api.put(`examens/epreuves/${epreuveId}/surveillants`, {user_ids: userIds}) as Promise<any>;
  }

  addCandidats(examenId: number, data: any) {
    return this.api.post(`examens/${examenId}/candidats`, data) as Promise<any>;
  }

  removeCandidat(id: number) {
    return this.api.delete(`examens/candidats/${id}`) as Promise<any>;
  }

  distribute(examenId: number, salleIds: number[]) {
    return this.api.post(`examens/${examenId}/repartition`, {salle_ids: salleIds}) as Promise<any>;
  }

  notes(epreuveId: number) {
    return this.api.get(`examens/epreuves/${epreuveId}/notes`) as Promise<any>;
  }

  saveNotes(epreuveId: number, notes: any[]) {
    return this.api.put(`examens/epreuves/${epreuveId}/notes`, {notes}) as Promise<any>;
  }

  deliberate(examenId: number) {
    return this.api.post(`examens/${examenId}/deliberer`, {}) as Promise<any>;
  }

  publish(examenId: number) {
    return this.api.post(`examens/${examenId}/publier`, {}) as Promise<any>;
  }
}
