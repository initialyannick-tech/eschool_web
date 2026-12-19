import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {saveBlob} from '../../../../shared/utils/download';
import {BackupService} from '../../services/backup.service';

@Component({
  selector: 'app-sauvegardes',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './sauvegardes.page.html',
  styleUrls: ['./sauvegardes.page.scss']
})
export class SauvegardesPage extends ModulePageBase<'sauvegardes'> {
  private readonly backups = inject(BackupService);

  activeTab: 'sauvegardes' = 'sauvegardes';
  items: any[] = [];
  configuration: any = {};
  form = {libelle: '', avec_fichiers: true};
  controls: Record<string, any> = {};

  get visibleTabs(): 'sauvegardes'[] {
    return ['sauvegardes'];
  }

  ngOnInit(): void {
    void this.loadAll();
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    await this.load(async () => {
      const response = await this.backups.list();
      this.items = response.data;
      this.configuration = response.configuration ?? {};
    });
    this.isLoading = false;
  }

  async create(): Promise<void> {
    await this.performSave(async () => {
      await this.backups.create({libelle: this.form.libelle || null, avec_fichiers: this.form.avec_fichiers});
      this.form.libelle = '';
      await this.loadAll();
    }, 'Sauvegarde créée.');
  }

  async download(item: any): Promise<void> {
    await this.load(async () => saveBlob(await this.backups.download(item.nom), item.nom));
  }

  async verify(item: any): Promise<void> {
    await this.load(async () => { this.controls[item.nom] = (await this.backups.verify(item.nom)).data; });
  }

  async restore(item: any): Promise<void> {
    const result = await Swal.fire({
      title: 'Restaurer la sauvegarde',
      html: `Les données actuelles seront <strong>remplacées</strong> par celles du ${item.date}.<br>Une sauvegarde de l’état actuel sera créée automatiquement.<br><br>Saisissez <strong>RESTAURER</strong> pour confirmer.`,
      input: 'text',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Restaurer',
      cancelButtonText: 'Annuler',
      inputValidator: value => value !== 'RESTAURER' ? 'Saisissez RESTAURER en majuscules.' : null
    });
    if (!result.isConfirmed) return;
    await this.performSave(async () => {
      const response = await this.backups.restore(item.nom, {confirmation: result.value, avec_fichiers: true});
      this.successMessage = response.message;
      await this.loadAll();
    }, 'Restauration terminée.');
  }

  async remove(item: any): Promise<void> {
    const result = await Swal.fire({title: 'Supprimer la sauvegarde', text: item.nom, icon: 'warning', showCancelButton: true, confirmButtonText: 'Supprimer', cancelButtonText: 'Annuler'});
    if (!result.isConfirmed) return;
    await this.performSave(async () => {
      await this.backups.delete(item.nom);
      await this.loadAll();
    }, 'Sauvegarde supprimée.');
  }

  formatSize(bytes: number): string {
    if (!bytes) return '—';
    return bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
}
