import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class AuditService {
  private readonly api = inject(ApiService);

  logs(filters: Record<string, any>, page = 1) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) params.set(key, String(value));
    });
    params.set('page', String(page));
    return this.api.get(`journal-activite?${params.toString()}`) as Promise<any>;
  }

  references() {
    return this.api.get('journal-activite/references') as Promise<any>;
  }
}
