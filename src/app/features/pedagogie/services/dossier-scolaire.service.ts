import {inject, Injectable} from '@angular/core';
import {ApiService} from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root'
})
export class DossierScolaireService {
  private readonly api = inject(ApiService);

  parcours(eleveId: number) {
    return this.api.get(`dossiers-eleves/${eleveId}/parcours`) as Promise<any>;
  }

  documents(eleveId: number) {
    return this.api.get(`documents-eleves?eleve_id=${eleveId}`) as Promise<any>;
  }

  categories() {
    return this.api.get('documents-eleves/categories') as Promise<any>;
  }

  uploadDocument(eleveId: number, data: FormData) {
    return this.api.postFormData(`dossiers-eleves/${eleveId}/documents`, data) as Promise<any>;
  }

  downloadDocument(id: number) {
    return this.api.getBlob(`documents-eleves/${id}/telecharger`);
  }

  archiveDocument(id: number, archive: boolean) {
    return this.api.patch(`documents-eleves/${id}/archive`, {archive}) as Promise<any>;
  }

  deleteDocument(id: number) {
    return this.api.delete(`documents-eleves/${id}`) as Promise<any>;
  }

  card(eleveId: number, anneeScolaireId?: number | string) {
    const query = anneeScolaireId ? `?annee_scolaire_id=${anneeScolaireId}` : '';
    return this.api.get(`dossiers-eleves/${eleveId}/carte${query}`) as Promise<any>;
  }

  classCards(classeId: number | string) {
    return this.api.get(`classes/${classeId}/cartes-scolaires`) as Promise<any>;
  }

  attestation(eleveId: number, type: string, anneeScolaireId?: number | string) {
    const params = new URLSearchParams({type});
    if (anneeScolaireId) params.set('annee_scolaire_id', String(anneeScolaireId));
    return this.api.get(`dossiers-eleves/${eleveId}/attestation?${params.toString()}`) as Promise<any>;
  }

  uploadPhoto(eleveId: number, file: File) {
    const data = new FormData();
    data.append('photo', file);
    return this.api.postFormData(`dossiers-eleves/${eleveId}/photo`, data) as Promise<any>;
  }
}
