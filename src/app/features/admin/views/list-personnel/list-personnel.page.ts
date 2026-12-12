import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ApiService} from '../../../../core/services/api.service';
import {AuthService} from '../../../../core/services/auth.service';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-list-personnel',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './list-personnel.page.html',
  styleUrls: ['./list-personnel.page.scss']
})
export class ListPersonnelPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly permissions = new Set<string>(this.auth.getPermissions());

  personnels: any[] = [];
  comptesDisponibles: any[] = [];
  isLoading = true;
  isSaving = false;
  errorMessage = '';
  successMessage = '';
  recherche = '';
  editingId: number | null = null;
  form = this.emptyForm();

  get canCreate(): boolean {
    return this.permissions.has('personnel.management') || this.permissions.has('personnel.creer');
  }

  get canEdit(): boolean {
    return this.permissions.has('personnel.management') || this.permissions.has('personnel.modifier');
  }

  get canDelete(): boolean {
    return this.permissions.has('personnel.management') || this.permissions.has('personnel.supprimer');
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading = true;
    try {
      const query = this.recherche.trim() ? `?recherche=${encodeURIComponent(this.recherche.trim())}` : '';
      const response: any = await this.api.get(`personnels${query}`);
      this.personnels = response.data ?? [];
      if (this.canCreate || this.canEdit) {
        const options: any = await this.api.get('personnels/options/comptes');
        this.comptesDisponibles = options.data ?? [];
      }
      this.errorMessage = '';
    } catch (error: any) {
      this.errorMessage = error?.error?.message || 'Impossible de charger le personnel.';
    } finally {
      this.isLoading = false;
    }
  }

  selectAccount(userId: string): void {
    const user = this.comptesDisponibles.find((account) => Number(account.id) === Number(userId));
    if (!user) return;
    this.form.nom = user.nom;
    this.form.prenom = user.prenom;
    this.form.email = user.email;
    if (user.role?.code === 'enseignant') {
      this.form.type = 'enseignant';
      this.form.fonction = this.form.fonction || 'Enseignant';
    } else {
      this.form.type = 'administratif';
    }
  }

  edit(personnel: any): void {
    this.editingId = personnel.id;
    this.form = {
      utilisateur_id: personnel.utilisateur_id ? String(personnel.utilisateur_id) : '',
      type: personnel.type,
      matricule: personnel.matricule ?? '',
      nom: personnel.nom,
      prenom: personnel.prenom,
      email: personnel.email ?? '',
      telephone: personnel.telephone ?? '',
      adresse: personnel.adresse ?? '',
      fonction: personnel.fonction,
      service: personnel.service ?? '',
      statut: personnel.statut ?? '',
      specialite: personnel.specialite ?? '',
      date_embauche: personnel.date_embauche ?? '',
      informations_contrat: personnel.informations_contrat ?? '',
      actif: Boolean(personnel.actif)
    };
    if (personnel.utilisateur && !this.comptesDisponibles.some((account) => account.id === personnel.utilisateur.id)) {
      this.comptesDisponibles = [...this.comptesDisponibles, personnel.utilisateur];
    }
    this.successMessage = '';
    this.errorMessage = '';
  }

  cancelEdit(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.errorMessage = '';
  }

  async save(): Promise<void> {
    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';
    const payload = {
      ...this.form,
      utilisateur_id: this.form.utilisateur_id ? Number(this.form.utilisateur_id) : null,
      date_embauche: this.form.date_embauche || null,
      statut: this.form.statut || null
    };

    try {
      if (this.editingId) {
        await this.api.put(`personnels/${this.editingId}`, payload);
        this.successMessage = 'Fiche du personnel mise à jour.';
      } else {
        await this.api.post('personnels', payload);
        this.successMessage = 'Fiche du personnel créée.';
      }
      this.editingId = null;
      this.form = this.emptyForm();
      await this.load();
    } catch (error: any) {
      const validationErrors = error?.error?.errors;
      this.errorMessage = String(validationErrors ? Object.values(validationErrors).flat()[0] : error?.error?.message || 'Impossible d’enregistrer la fiche.');
    } finally {
      this.isSaving = false;
    }
  }

  async deactivate(personnel: any): Promise<void> {
    if (!window.confirm(`Désactiver la fiche de ${personnel.prenom} ${personnel.nom} ?`)) return;
    try {
      await this.api.delete(`personnels/${personnel.id}`);
      this.successMessage = 'Fiche du personnel désactivée.';
      await this.load();
    } catch (error: any) {
      this.errorMessage = error?.error?.message || 'Impossible de désactiver la fiche.';
    }
  }

  private emptyForm() {
    return {
      utilisateur_id: '',
      type: 'administratif',
      matricule: '',
      nom: '',
      prenom: '',
      email: '',
      telephone: '',
      adresse: '',
      fonction: '',
      service: '',
      statut: '',
      specialite: '',
      date_embauche: '',
      informations_contrat: '',
      actif: true
    };
  }
}
