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
export class ReportingService {
  private readonly api = inject(ApiService);
  private readonly base = 'reporting';

  dashboard(anneeScolaireId?: string) {
    return this.api.get(`${this.base}/tableau-de-bord${query({annee_scolaire_id: anneeScolaireId})}`) as Promise<any>;
  }

  references() {
    return this.api.get(`${this.base}/statistiques/references`) as Promise<any>;
  }

  schoolStats(filters: Record<string, any>) {
    return this.api.get(`${this.base}/statistiques/scolaires${query(filters)}`) as Promise<any>;
  }

  financialStats(filters: Record<string, any>) {
    return this.api.get(`${this.base}/statistiques/financieres${query(filters)}`) as Promise<any>;
  }

  reports() {
    return this.api.get(`${this.base}/rapports`) as Promise<any>;
  }

  report(type: string, filters: Record<string, any>) {
    return this.api.get(`${this.base}/rapports/${type}${query({...filters, format: 'json'})}`) as Promise<any>;
  }

  reportPdf(type: string, filters: Record<string, any>) {
    return this.api.get(`${this.base}/rapports/${type}${query({...filters, format: 'pdf'})}`) as Promise<any>;
  }

  exportReport(type: string, filters: Record<string, any>, format: 'csv' | 'excel') {
    return this.api.getBlob(`${this.base}/rapports/${type}${query({...filters, format})}`);
  }
}
