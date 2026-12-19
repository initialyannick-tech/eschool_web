import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class DisciplineService {
  private readonly api = inject(ApiService);

  references() {
    return this.api.get('discipline/references') as Promise<any>;
  }

  list(filters: Record<string, any>, page = 1) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) params.set(key, String(value));
    });
    params.set('page', String(page));
    return this.api.get(`discipline?${params.toString()}`) as Promise<any>;
  }

  save(data: any, id?: number) {
    return id ? this.api.put(`discipline/${id}`, data) as Promise<any> : this.api.post('discipline', data) as Promise<any>;
  }

  close(id: number, decision: string) {
    return this.api.post(`discipline/${id}/cloturer`, {decision}) as Promise<any>;
  }

  notify(id: number) {
    return this.api.post(`discipline/${id}/notifier`, {}) as Promise<any>;
  }
}
