import {Component, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {ApiService} from '../../../../core/services/api.service';
import {DossierEleve} from '../../models/dossier';
import {InfoEleveComponent} from '../../components/tabs/info-eleve/info-eleve.component';
import {ParcoursEleveComponent} from '../../components/tabs/parcours-eleve/parcours-eleve.component';
import {DocumentsEleveComponent} from '../../components/tabs/documents-eleve/documents-eleve.component';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {FormsModule} from '@angular/forms';
import {AuthService} from '../../../../core/services/auth.service';

@Component({
  selector: 'app-detail-eleve',
  standalone: true,
  imports: [CommonModule, FormsModule, InfoEleveComponent, ParcoursEleveComponent, DocumentsEleveComponent, PageHeaderComponent],
  templateUrl: './detail-eleve.page.html',
  styleUrls: ['./detail-eleve.page.scss']
})
export class DetailElevePage {

  route = inject(ActivatedRoute)
  codeEleve = this.route.snapshot.paramMap.get('code')

  apiService = inject(ApiService)
  auth = inject(AuthService)
  dossier: DossierEleve = {}
  isLoad: boolean = true
  tabSelected: number = 0
  classes: any[] = []
  inscriptions: any[] = []
  enrollmentForm = { classe_id: '', date_inscription: new Date().toISOString().slice(0, 10), statut: 'confirmee' }
  isSavingEnrollment = false
  enrollmentError = ''
  enrollmentSuccess = ''
  private readonly permissions = new Set<string>(this.auth.getPermissions())

  get canViewEnrollments(): boolean {
    return this.permissions.has('inscription.management')
      || this.permissions.has('inscription.consulter')
      || this.permissions.has('inscription.creer')
  }

  get canCreateEnrollment(): boolean {
    return this.permissions.has('inscription.management') || this.permissions.has('inscription.creer')
  }


  ngOnInit() {
    this.getEleve()
  }


  getEleve() {
    this.apiService.get('eleves/' + this.codeEleve).then((data: any) => {
      this.dossier = data.data
      this.isLoad = false
      if (this.canViewEnrollments && this.dossier.id) {
        void this.loadEnrollments();
      }
    })
  }

  async loadEnrollments() {
    try {
      const [enrollments, classes]: any[] = await Promise.all([
        this.apiService.get('inscriptions/eleve/' + this.dossier.id),
        this.canCreateEnrollment ? this.apiService.get('classe/liste') : Promise.resolve({data: []})
      ]);
      this.inscriptions = enrollments.data;
      this.classes = classes.data;
    } catch (error: any) {
      this.enrollmentError = error?.error?.message || 'Impossible de charger les inscriptions.';
    }
  }

  async saveEnrollment() {
    if (!this.dossier.id || !this.enrollmentForm.classe_id) return;
    this.isSavingEnrollment = true;
    this.enrollmentError = '';
    this.enrollmentSuccess = '';
    try {
      await this.apiService.post('inscriptions', {
        eleve_id: this.dossier.id,
        classe_id: Number(this.enrollmentForm.classe_id),
        date_inscription: this.enrollmentForm.date_inscription,
        statut: this.enrollmentForm.statut
      });
      this.enrollmentForm.classe_id = '';
      this.enrollmentSuccess = 'Inscription enregistrée.';
      await this.loadEnrollments();
    } catch (error: any) {
      const validationErrors = error?.error?.errors;
      this.enrollmentError = String(validationErrors ? Object.values(validationErrors).flat()[0] : error?.error?.message || 'Impossible d’enregistrer l’inscription.');
    } finally {
      this.isSavingEnrollment = false;
    }
  }

  changeTab(index: number) {
    this.tabSelected = index
  }

}
