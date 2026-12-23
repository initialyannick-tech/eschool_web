import {CommonModule} from '@angular/common';
import {Component, inject, input} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {AuthService} from '../../../../../core/services/auth.service';
import {DossierScolaireService} from '../../../services/dossier-scolaire.service';
import {AttestationType, DocumentScolaireService} from '../../../services/document-scolaire.service';

/**
 * Documents du dossier élève (§6.5, §6.11), carte scolaire (§6.6) et attestations (§6.7).
 */
@Component({
  selector: 'app-documents-eleve',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './documents-eleve.component.html',
  styleUrls: ['./documents-eleve.component.scss']
})
export class DocumentsEleveComponent {
  private readonly dossier = inject(DossierScolaireService);
  readonly documentsScolaires = inject(DocumentScolaireService);
  private readonly permissions = new Set<string>(inject(AuthService).getPermissions());

  eleve = input.required<any>();

  isLoading = true;
  isSaving = false;
  errorMessage = '';
  successMessage = '';
  documents: any[] = [];
  categories: any[] = [];
  showArchived = false;
  form = {categorie: 'acte_naissance', libelle: ''};
  file: File | null = null;
  attestationType: AttestationType = 'scolarite';
  radiation = {date: new Date().toISOString().slice(0, 10), motif: ''};

  get canManage(): boolean {
    return this.hasAny(['document_eleve.management', 'document_eleve.creer', 'dossier_scolaire.management']);
  }

  get canDelete(): boolean {
    return this.hasAny(['document_eleve.management', 'document_eleve.supprimer']);
  }

  get canGenerate(): boolean {
    return this.hasAny(['carte_scolaire.management', 'carte_scolaire.generer', 'dossier_scolaire.management', 'inscription.management', 'eleve.management']);
  }

  get canChangePhoto(): boolean {
    return this.hasAny(['eleve.management', 'eleve.modifier', 'dossier_scolaire.management', 'carte_scolaire.management']);
  }

  get visibleDocuments(): any[] {
    return this.documents.filter(document => this.showArchived || !document.archive);
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading = true;
    try {
      const [documents, categories] = await Promise.all([this.dossier.documents(this.eleve().id), this.dossier.categories()]);
      this.documents = documents.data;
      this.categories = categories.data;
    } catch (error) {
      this.showError(error);
    } finally {
      this.isLoading = false;
    }
  }

  setFile(event: Event): void {
    this.file = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (this.file && !this.form.libelle) {
      this.form.libelle = this.file.name.replace(/\.[^.]+$/, '');
    }
  }

  async upload(fileInput: HTMLInputElement): Promise<void> {
    if (!this.file) return;
    await this.run(async () => {
      const data = new FormData();
      data.append('categorie', this.form.categorie);
      data.append('libelle', this.form.libelle);
      data.append('fichier', this.file as File);
      await this.dossier.uploadDocument(this.eleve().id, data);
      this.file = null;
      fileInput.value = '';
      this.form.libelle = '';
      await this.load();
    }, 'Document ajouté au dossier.');
  }

  async download(document: any): Promise<void> {
    await this.run(async () => {
      const blob = await this.dossier.downloadDocument(document.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.fichier_nom || 'document';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  async toggleArchive(document: any): Promise<void> {
    await this.run(async () => {
      await this.dossier.archiveDocument(document.id, !document.archive);
      await this.load();
    }, document.archive ? 'Document restauré.' : 'Document archivé.');
  }

  async remove(document: any): Promise<void> {
    const confirmation = await Swal.fire({
      title: 'Supprimer le document',
      text: `Supprimer définitivement « ${document.libelle} » ?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Non'
    });
    if (!confirmation.isConfirmed) return;
    await this.run(async () => {
      await this.dossier.deleteDocument(document.id);
      await this.load();
    }, 'Document supprimé.');
  }

  async printCard(): Promise<void> {
    await this.run(async () => {
      await this.documentsScolaires.printCards([(await this.dossier.card(this.eleve().id)).data]);
    });
  }

  async printAttestation(): Promise<void> {
    await this.run(async () => {
      const data = (await this.dossier.attestation(this.eleve().id, this.attestationType)).data;
      if (this.attestationType !== 'preinscription' && !data.classe) {
        throw {error: {message: 'L’élève doit être inscrit dans une classe pour générer ce document.'}};
      }
      await this.documentsScolaires.print(this.attestationType, {
        ...data,
        date_radiation: this.radiation.date,
        motif: this.attestationType === 'radiation' ? this.radiation.motif : null
      });
    });
  }

  async changePhoto(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    await this.run(async () => {
      await this.dossier.uploadPhoto(this.eleve().id, file);
    }, 'Photo de l’élève mise à jour : elle figurera sur la carte scolaire.');
  }

  formatSize(bytes: number): string {
    if (!bytes) return '—';
    return bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }

  private hasAny(codes: string[]): boolean {
    return codes.some(code => this.permissions.has(code));
  }

  private async run(action: () => Promise<void>, success = ''): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';
    this.isSaving = true;
    try {
      await action();
      this.successMessage = success;
    } catch (error) {
      this.showError(error);
    } finally {
      this.isSaving = false;
    }
  }

  private showError(error: any): void {
    const validationErrors = error?.error?.errors;
    const first = validationErrors ? Object.values(validationErrors).flat()[0] : null;
    this.errorMessage = String(first || error?.error?.message || 'Une erreur est survenue.');
  }
}
