import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class BackupService {
  private readonly api = inject(ApiService);

  list() {
    return this.api.get('sauvegardes') as Promise<any>;
  }

  create(data: any) {
    return this.api.post('sauvegardes', data) as Promise<any>;
  }

  download(name: string) {
    return this.api.getBlob(`sauvegardes/${encodeURIComponent(name)}/telecharger`);
  }

  verify(name: string) {
    return this.api.post(`sauvegardes/${encodeURIComponent(name)}/verifier`, {}) as Promise<any>;
  }

  restore(name: string, data: any) {
    return this.api.post(`sauvegardes/${encodeURIComponent(name)}/restaurer`, data) as Promise<any>;
  }

  delete(name: string) {
    return this.api.delete(`sauvegardes/${encodeURIComponent(name)}`) as Promise<any>;
  }
}
