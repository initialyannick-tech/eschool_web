import {inject, Injectable} from '@angular/core';
import {ApiService} from './api.service';

export interface Etablissement {
  id?: number | null;
  configure?: boolean;
  nom: string;
  sigle?: string | null;
  adresse?: string | null;
  ville?: string | null;
  pays?: string | null;
  telephone?: string | null;
  email?: string | null;
  site_web?: string | null;
  directeur?: string | null;
  devise?: string | null;
  monnaie?: string | null;
  statut?: string | null;
  informations_administratives?: string | null;
  informations_contact?: string | null;
  mode_seuil_paiement?: 'aucun' | 'paiement_partiel' | 'pourcentage' | 'montant' | 'integralite';
  valeur_seuil_paiement?: number;
  expiration_session_minutes?: number;
  logo?: string | null;
  peut_modifier?: boolean;
}

/**
 * Informations de l'établissement (§4.1), mises en cache pour les documents générés.
 */
@Injectable({
  providedIn: 'root'
})
export class EtablissementService {
  private readonly api = inject(ApiService);
  private cache: Promise<Etablissement> | null = null;

  get(refresh = false): Promise<Etablissement> {
    if (!this.cache || refresh) {
      this.cache = (this.api.get('etablissement') as Promise<any>)
        .then(response => response?.data ?? {nom: 'eSchool'})
        .catch(error => {
          this.cache = null;
          throw error;
        });
    }
    return this.cache;
  }

  save(data: Partial<Etablissement>) {
    this.cache = null;
    return this.api.put('etablissement', data) as Promise<any>;
  }

  uploadLogo(file: File) {
    const data = new FormData();
    data.append('logo', file);
    this.cache = null;
    return this.api.postFormData('etablissement/logo', data) as Promise<any>;
  }

  statutLabel(value?: string | null): string {
    const labels: Record<string, string> = {
      public: 'Public',
      prive_reconnu: 'Privé reconnu',
      prive_non_reconnu: 'Privé non reconnu'
    };
    return value ? labels[value] ?? value : '—';
  }
}
