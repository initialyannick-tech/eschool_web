import {CommonModule} from '@angular/common';
import {Component, inject, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {AuthService} from '../../../../core/services/auth.service';
import {DocumentPrintService} from '../../../../core/services/document-print.service';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {SuiviScolaireService} from '../../services/suivi-scolaire.service';

type SuiviTab = 'notes' | 'appels' | 'bulletins';

@Component({
  selector: 'app-suivi-scolaire',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './suivi-scolaire.page.html',
  styleUrls: ['./suivi-scolaire.page.scss']
})
export class SuiviScolairePage implements OnInit {
  private readonly service = inject(SuiviScolaireService);
  private readonly auth = inject(AuthService);
  private readonly documentPrint = inject(DocumentPrintService);

  readonly permissions = new Set<string>(this.auth.getPermissions());
  teacherScope = false;
  tab: SuiviTab = 'notes';
  references: any = {annees_scolaires: [], classes: [], matieres: [], emplois_du_temps: []};
  evaluations: any[] = [];
  students: any[] = [];
  bulletins: any[] = [];
  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  selectedYearId = '';
  selectedClassId = '';
  selectedSubjectId = '';
  selectedEvaluationId = '';
  selectedScheduleId = '';
  attendanceDate = new Date().toISOString().slice(0, 10);
  period = '';
  dateStart = '';
  dateEnd = '';

  evaluationForm = {
    libelle: '',
    type: 'Devoir',
    periode: '',
    date_evaluation: new Date().toISOString().slice(0, 10),
    bareme: 20,
    coefficient: 1
  };

  ngOnInit(): void {
    this.loadReferences();
  }

  get classes(): any[] {
    return this.references.classes.filter((item: any) =>
      !this.selectedYearId || String(item.annee_scolaire_id) === this.selectedYearId
    );
  }

  get subjects(): any[] {
    if (!this.teacherScope || !this.selectedClassId) {
      return this.references.matieres;
    }
    const scheduleSubjectIds = this.references.emplois_du_temps
      .filter((item: any) => String(item.classe_id) === this.selectedClassId)
      .map((item: any) => String(item.matiere_id));
    return this.references.matieres.filter((item: any) => scheduleSubjectIds.includes(String(item.id)));
  }

  get schedules(): any[] {
    return this.references.emplois_du_temps.filter((item: any) =>
      (!this.selectedYearId || String(item.annee_scolaire_id) === this.selectedYearId) &&
      (!this.selectedClassId || String(item.classe_id) === this.selectedClassId)
    );
  }

  get canGenerateBulletins(): boolean {
    return this.hasPermission('bulletin.management') || this.hasPermission('bulletin.generer');
  }

  get canValidateBulletins(): boolean {
    return this.hasPermission('bulletin.management') || this.hasPermission('bulletin.valider');
  }

  get canValidateNotes(): boolean {
    return this.hasPermission('note.management') || this.hasPermission('note.valider');
  }

  get canSaveNotes(): boolean {
    return this.hasPermission('note.management') || this.hasPermission('note.saisir');
  }

  get pendingNotesCount(): number {
    return this.students.filter(student => student.statut === 'en_attente').length;
  }

  get selectedEvaluation(): any {
    return this.evaluations.find(item => String(item.id) === this.selectedEvaluationId);
  }

  selectTab(tab: SuiviTab): void {
    this.tab = tab;
    this.clearFeedback();
    if (tab === 'bulletins') {
      this.loadBulletins();
    } else if (tab === 'notes') {
      this.loadEvaluationRoster();
    }
  }

  async loadReferences(): Promise<void> {
    this.loading = true;
    try {
      const response = await this.service.references();
      this.references = response.data;
      this.teacherScope = Boolean(this.references.enseignant);
      const activeYear = this.references.annees_scolaires.find((item: any) => item.active);
      this.selectedYearId = String(activeYear?.id ?? this.references.annees_scolaires[0]?.id ?? '');
      const firstClass = this.classes[0];
      this.selectedClassId = String(firstClass?.id ?? '');
      this.selectedSubjectId = String(this.subjects[0]?.id ?? '');
      this.selectedScheduleId = String(this.schedules[0]?.id ?? '');
      if (this.selectedClassId) {
        await this.loadEvaluations();
      }
    } catch (error) {
      this.showError(error);
    } finally {
      this.loading = false;
    }
  }

  async onYearChange(): Promise<void> {
    this.selectedClassId = String(this.classes[0]?.id ?? '');
    this.onClassChange();
  }

  async onClassChange(): Promise<void> {
    const selectedClass = this.references.classes.find((item: any) => String(item.id) === this.selectedClassId);
    if (selectedClass?.annee_scolaire_id) {
      this.selectedYearId = String(selectedClass.annee_scolaire_id);
    }
    this.selectedSubjectId = String(this.subjects[0]?.id ?? '');
    this.selectedScheduleId = String(this.schedules[0]?.id ?? '');
    this.students = [];
    this.bulletins = [];
    await this.loadEvaluations();
    if (this.tab === 'bulletins') {
      await this.loadBulletins();
    }
  }

  async loadEvaluations(): Promise<void> {
    if (!this.selectedClassId || !this.selectedYearId) {
      this.evaluations = [];
      return;
    }
    try {
      const response = await this.service.evaluations({
        annee_scolaire_id: this.selectedYearId,
        classe_id: this.selectedClassId
      });
      this.evaluations = response.data ?? [];
      if (this.selectedEvaluationId && !this.evaluations.some(item => String(item.id) === this.selectedEvaluationId)) {
        this.selectedEvaluationId = '';
      }
      if (!this.selectedEvaluationId && this.evaluations.length) {
        this.selectedEvaluationId = String(this.evaluations[0].id);
        await this.loadEvaluationRoster();
      }
    } catch (error) {
      this.showError(error);
    }
  }

  async loadEvaluationRoster(): Promise<void> {
    if (!this.selectedEvaluationId) {
      this.students = [];
      return;
    }
    try {
      const response = await this.service.evaluationRoster(Number(this.selectedEvaluationId));
      this.students = (response.data?.eleves ?? []).map((student: any) => ({...student, motif: ''}));
    } catch (error) {
      this.showError(error);
    }
  }

  async createEvaluation(): Promise<void> {
    if (!this.selectedClassId || !this.selectedYearId || !this.selectedSubjectId) {
      this.errorMessage = 'Sélectionnez l’année, la classe et la matière.';
      return;
    }
    this.clearFeedback();
    this.saving = true;
    try {
      const response = await this.service.createEvaluation({
        ...this.evaluationForm,
        annee_scolaire_id: Number(this.selectedYearId),
        classe_id: Number(this.selectedClassId),
        matiere_id: Number(this.selectedSubjectId)
      });
      this.successMessage = response.message ?? 'Évaluation créée.';
      this.evaluationForm.libelle = '';
      await this.loadEvaluations();
      if (response.data?.id) {
        this.selectedEvaluationId = String(response.data.id);
        await this.loadEvaluationRoster();
      }
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving = false;
    }
  }

  async saveNotes(): Promise<void> {
    const notes = this.students
      .filter(student => student.valeur !== '' && student.valeur !== null && student.valeur !== undefined)
      .map(student => ({
        eleve_id: student.eleve_id,
        valeur: Number(student.valeur),
        observation: student.observation || null,
        motif: student.motif || null
      }));
    if (!this.selectedEvaluationId || notes.length === 0) {
      this.errorMessage = 'Saisissez au moins une note.';
      return;
    }
    this.clearFeedback();
    this.saving = true;
    try {
      const response = await this.service.saveNotes(Number(this.selectedEvaluationId), notes);
      this.successMessage = response.message ?? 'Notes enregistrées.';
      await this.loadEvaluationRoster();
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving = false;
    }
  }

  async validatePendingNotes(): Promise<void> {
    if (!this.selectedEvaluationId || this.pendingNotesCount === 0) {
      return;
    }
    this.clearFeedback();
    this.saving = true;
    try {
      const response = await this.service.validateNotes(Number(this.selectedEvaluationId));
      this.successMessage = response.message ?? 'Notes validées.';
      await this.loadEvaluationRoster();
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving = false;
    }
  }

  async loadAttendanceRoster(): Promise<void> {
    if (!this.selectedScheduleId || !this.attendanceDate) {
      this.students = [];
      return;
    }
    this.clearFeedback();
    try {
      const response = await this.service.attendanceRoster(Number(this.selectedScheduleId), this.attendanceDate);
      this.students = (response.data?.eleves ?? []).map((student: any) => ({
        ...student,
        heure: String(student.heure ?? '').slice(0, 5)
      }));
    } catch (error) {
      this.showError(error);
    }
  }

  async saveAttendance(): Promise<void> {
    if (!this.selectedScheduleId || this.students.length === 0) {
      this.errorMessage = 'Chargez la liste des élèves avant d’enregistrer l’appel.';
      return;
    }
    this.clearFeedback();
    this.saving = true;
    try {
      const presences = this.students.map(student => ({
        eleve_id: student.eleve_id,
        statut: student.statut,
        minutes_retard: student.statut === 'retard' ? Number(student.minutes_retard || 1) : null,
        motif: student.motif || null,
        heure: student.statut === 'retard' ? (student.heure || null) : null,
        justification: student.justification || null,
        observation: student.observation || null
      }));
      const response = await this.service.saveAttendance(
        Number(this.selectedScheduleId),
        this.attendanceDate,
        presences
      );
      this.successMessage = response.message ?? 'Appel enregistré.';
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving = false;
    }
  }

  async loadBulletins(): Promise<void> {
    if (!this.selectedClassId || !this.selectedYearId) {
      this.bulletins = [];
      return;
    }
    try {
      const response = await this.service.bulletins({
        annee_scolaire_id: this.selectedYearId,
        classe_id: this.selectedClassId,
        periode: this.period
      });
      this.bulletins = response.data ?? [];
    } catch (error) {
      this.showError(error);
    }
  }

  async generateBulletins(): Promise<void> {
    if (!this.selectedYearId || !this.selectedClassId || !this.period || !this.dateStart || !this.dateEnd) {
      this.errorMessage = 'Renseignez l’année, la classe, la période et les dates.';
      return;
    }
    this.clearFeedback();
    this.saving = true;
    try {
      const response = await this.service.generateBulletins({
        annee_scolaire_id: Number(this.selectedYearId),
        classe_id: Number(this.selectedClassId),
        periode: this.period,
        date_debut: this.dateStart,
        date_fin: this.dateEnd
      });
      this.bulletins = response.data ?? [];
      this.successMessage = response.message ?? 'Bulletins générés.';
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving = false;
    }
  }

  async saveDecision(bulletin: any, validate: boolean): Promise<void> {
    this.clearFeedback();
    this.saving = true;
    try {
      const response = await this.service.updateBulletin(bulletin.id, {
        decision: bulletin.decision,
        appreciation: bulletin.appreciation || null,
        valider: validate
      });
      Object.assign(bulletin, response.data);
      this.successMessage = response.message ?? 'Bulletin mis à jour.';
    } catch (error) {
      this.showError(error);
    } finally {
      this.saving = false;
    }
  }

  async printBulletin(bulletin: any): Promise<void> {
    const escape = (value: unknown) => this.documentPrint.escape(value);
    const subjects = (bulletin.donnees?.matieres ?? []).map((subject: any) => {
      const evaluations = (subject.evaluations ?? []).map((evaluation: any) =>
        `${escape(evaluation.libelle)} : ${escape(evaluation.valeur)}/${escape(evaluation.bareme)}`
      ).join('<br>');
      return `<tr><td>${escape(subject.matiere)}</td><td>${evaluations || '—'}</td><td class="num">${escape(subject.coefficient)}</td><td class="num">${escape(subject.moyenne ?? '—')}</td></tr>`;
    }).join('');
    const attendance = bulletin.donnees?.assiduite ?? {};
    const studentName = `${bulletin.eleve?.prenom ?? ''} ${bulletin.eleve?.nom ?? ''}`.trim();
    try {
      await this.documentPrint.print(_etablissement => ({
        titre: 'Bulletin scolaire',
        sousTitre: `${escape(bulletin.periode)} · ${escape(bulletin.anneeScolaire?.libelle ?? '')}`,
        reference: bulletin.eleve?.matricule,
        signature: true,
        corps: `
          <section class="lead">
            <p><strong>Élève :</strong> ${escape(studentName)} · <strong>Classe :</strong> ${escape(bulletin.classe?.nom)}</p>
            <p><strong>Période :</strong> du ${this.documentPrint.formatDate(bulletin.date_debut)} au ${this.documentPrint.formatDate(bulletin.date_fin)}</p>
            <p><strong>Moyenne générale :</strong> ${escape(bulletin.moyenne_generale ?? '—')} / 20 · <strong>Rang :</strong> ${escape(bulletin.rang ?? '—')}</p>
            <p><strong>Décision :</strong> ${escape(this.decisionLabel(bulletin.decision))}</p>
          </section>
          <table><thead><tr><th>Matière</th><th>Évaluations</th><th class="num">Coefficient</th><th class="num">Moyenne / 20</th></tr></thead><tbody>${subjects || '<tr><td colspan="4">Aucune note validée pour cette période.</td></tr>'}</tbody></table>
          <p><strong>Assiduité :</strong> absences justifiées ${escape(attendance.absences_justifiees ?? 0)}, absences non justifiées ${escape(attendance.absences_non_justifiees ?? 0)}, retards ${escape(attendance.retards ?? 0)}.</p>
          <section><strong>Appréciation :</strong><p>${escape(bulletin.appreciation || '—')}</p></section>
        `
      }));
    } catch (error) {
      this.showError(error);
    }
  }

  private decisionLabel(value?: string | null): string {
    const labels: Record<string, string> = {
      admis: 'Admis',
      redouble: 'Redouble',
      passage_conditionnel: 'Passage conditionnel',
      a_suivre: 'À suivre'
    };
    return value ? labels[value] ?? value : 'À définir';
  }

  formatMoney(value: number | null | undefined): string {
    return new Intl.NumberFormat('fr-FR').format(Number(value ?? 0)) + ' FCFA';
  }

  private hasPermission(permission: string): boolean {
    return this.permissions.has(permission);
  }

  private clearFeedback(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private showError(error: any): void {
    const validationErrors = error?.error?.errors;
    const firstValidationError = validationErrors ? Object.values(validationErrors).flat()[0] : null;
    this.errorMessage = String(firstValidationError || error?.error?.message || 'Une erreur est survenue. Réessayez.');
  }
}
