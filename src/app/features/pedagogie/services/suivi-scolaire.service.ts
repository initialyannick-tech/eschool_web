import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({providedIn: 'root'})
export class SuiviScolaireService {
  private readonly api = inject(ApiService);
  private readonly baseUrl = 'suivi-scolaire';

  references() {
    return this.api.get(`${this.baseUrl}/references`) as Promise<any>;
  }

  evaluations(filters: Record<string, string | number>) {
    return this.api.get(`${this.baseUrl}/evaluations${this.query(filters)}`) as Promise<any>;
  }

  createEvaluation(data: Record<string, unknown>) {
    return this.api.post(`${this.baseUrl}/evaluations`, data) as Promise<any>;
  }

  evaluationRoster(id: number) {
    return this.api.get(`${this.baseUrl}/evaluations/${id}/notes`) as Promise<any>;
  }

  saveNotes(id: number, notes: unknown[]) {
    return this.api.put(`${this.baseUrl}/evaluations/${id}/notes`, {notes}) as Promise<any>;
  }

  validateNotes(id: number, eleveIds?: number[]) {
    return this.api.post(`${this.baseUrl}/evaluations/${id}/notes/valider`, eleveIds ? {eleve_ids: eleveIds} : {}) as Promise<any>;
  }

  attendanceRoster(scheduleId: number, date: string) {
    return this.api.get(`${this.baseUrl}/appels/eleves?emploi_du_temps_id=${scheduleId}&date=${encodeURIComponent(date)}`) as Promise<any>;
  }

  saveAttendance(emploiDuTempsId: number, date: string, presences: unknown[]) {
    return this.api.post(`${this.baseUrl}/appels`, {
      emploi_du_temps_id: emploiDuTempsId,
      date,
      presences
    }) as Promise<any>;
  }

  bulletins(filters: Record<string, string | number>) {
    return this.api.get(`${this.baseUrl}/bulletins${this.query(filters)}`) as Promise<any>;
  }

  generateBulletins(data: Record<string, unknown>) {
    return this.api.post(`${this.baseUrl}/bulletins/generer`, data) as Promise<any>;
  }

  updateBulletin(id: number, data: Record<string, unknown>) {
    return this.api.put(`${this.baseUrl}/bulletins/${id}`, data) as Promise<any>;
  }

  private query(filters: Record<string, string | number>): string {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) {
        params.set(key, String(value));
      }
    });
    const query = params.toString();
    return query ? `?${query}` : '';
  }
}
