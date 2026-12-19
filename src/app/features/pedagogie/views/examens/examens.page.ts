import {CommonModule} from '@angular/common';
import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import Swal from 'sweetalert2';
import {PageHeaderComponent} from '../../../../shared/components/page-header/page-header.component';
import {ModulePageBase} from '../../../../shared/utils/module-page.base';
import {DocumentPrintService} from '../../../../core/services/document-print.service';
import {ExamenService} from '../../services/examen.service';

type ExamenTab = 'examens' | 'epreuves' | 'candidats' | 'notes' | 'resultats';

@Component({
  selector: 'app-examens',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './examens.page.html',
  styleUrls: ['./examens.page.scss']
})
export class ExamensPage extends ModulePageBase<ExamenTab> {
  private readonly service = inject(ExamenService);
  private readonly printer = inject(DocumentPrintService);

  activeTab: ExamenTab = 'examens';
  references: any = {types: [], annees_scolaires: [], niveaux: [], classes: [], matieres: [], salles: [], surveillants: [], droits: {}};
  examens: any[] = [];
  yearFilter = '';
  selected: any = null;
  examForm = this.emptyExam();
  epreuveForm = this.emptyEpreuve();
  candidateClassIds = new Set<number>();
  roomIds: number[] = [];
  surveillantDraft: Record<number, number[]> = {};
  notesEpreuveId = '';
  notesRoster: any = null;

  ngOnInit(): void {
    void this.loadAll();
  }

  get droits(): any {
    return this.references.droits ?? {};
  }

  get visibleTabs(): ExamenTab[] {
    const tabs: ExamenTab[] = ['examens'];
    if (this.selected) {
      tabs.push('epreuves', 'candidats');
      if (this.droits.resultats) tabs.push('notes');
      tabs.push('resultats');
    }
    return tabs;
  }

  get locked(): boolean {
    return this.selected?.statut === 'publie';
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.clearFeedback();
    await this.load(async () => {
      this.references = (await this.service.references()).data;
      const active = this.references.annees_scolaires.find((year: any) => year.active);
      if (active && !this.yearFilter) this.yearFilter = String(active.id);
      if (active && !this.examForm.annee_scolaire_id) this.examForm.annee_scolaire_id = String(active.id);
    });
    await this.loadExams();
    if (this.selected) await this.openExam(this.selected.id, false);
    this.isLoading = false;
  }

  async loadExams(): Promise<void> {
    await this.load(async () => { this.examens = (await this.service.list(this.yearFilter)).data; });
  }

  async openExam(id: number, switchTab = true): Promise<void> {
    await this.load(async () => {
      this.selected = (await this.service.show(id)).data;
      this.surveillantDraft = {};
      this.selected.epreuves.forEach((epreuve: any) => this.surveillantDraft[epreuve.id] = epreuve.surveillants.map((user: any) => user.id));
      if (switchTab) this.activeTab = 'epreuves';
      if (this.notesEpreuveId && !this.selected.epreuves.some((e: any) => String(e.id) === String(this.notesEpreuveId))) {
        this.notesEpreuveId = '';
        this.notesRoster = null;
      }
    });
  }

  // ------------------------------------------------------------ Examens

  editExam(examen: any): void {
    this.examForm = {
      id: examen.id, annee_scolaire_id: String(examen.annee_scolaire_id), niveau_id: examen.niveau_id ? String(examen.niveau_id) : '',
      libelle: examen.libelle, type: examen.type, date_debut: examen.date_debut, date_fin: examen.date_fin,
      moyenne_admission: examen.moyenne_admission, description: examen.description ?? '', statut: examen.statut
    };
  }

  resetExam(): void {
    this.examForm = this.emptyExam(this.examForm.annee_scolaire_id);
  }

  async saveExam(): Promise<void> {
    const {id, ...payload} = this.examForm;
    const saved = await this.performSave(async () => {
      const response = await this.service.save(this.cleanPayload(payload, ['annee_scolaire_id', 'niveau_id']), id);
      await this.loadExams();
      await this.openExam(response.data.id, !id);
    }, id ? 'Examen modifié.' : 'Examen créé : ajoutez maintenant ses épreuves.');
    if (saved) this.resetExam();
  }

  async deleteExam(examen: any): Promise<void> {
    if (!(await this.confirm('Supprimer l’examen', `Supprimer « ${examen.libelle} » ?`))) return;
    await this.performSave(async () => {
      await this.service.delete(examen.id);
      if (this.selected?.id === examen.id) this.selected = null;
      await this.loadExams();
    }, 'Examen supprimé.');
  }

  // ------------------------------------------------------------ Épreuves

  editEpreuve(epreuve: any): void {
    this.epreuveForm = {
      id: epreuve.id, matiere_id: String(epreuve.matiere_id), date_epreuve: epreuve.date_epreuve, heure_debut: epreuve.heure_debut,
      heure_fin: epreuve.heure_fin, coefficient: epreuve.coefficient, bareme: epreuve.bareme
    };
  }

  resetEpreuve(): void {
    this.epreuveForm = this.emptyEpreuve();
  }

  async saveEpreuve(): Promise<void> {
    const {id, ...payload} = this.epreuveForm;
    const saved = await this.performSave(async () => {
      await this.service.saveEpreuve(this.selected.id, this.cleanPayload(payload, ['matiere_id', 'coefficient', 'bareme']), id);
      await this.openExam(this.selected.id, false);
    }, id ? 'Épreuve modifiée.' : 'Épreuve ajoutée.');
    if (saved) this.resetEpreuve();
  }

  async deleteEpreuve(epreuve: any): Promise<void> {
    if (!(await this.confirm('Supprimer l’épreuve', `Supprimer l’épreuve de ${epreuve.matiere} ?`))) return;
    await this.performSave(async () => {
      await this.service.deleteEpreuve(epreuve.id);
      await this.openExam(this.selected.id, false);
    }, 'Épreuve supprimée.');
  }

  toggleSurveillant(epreuveId: number, userId: number, checked: boolean): void {
    const current = new Set(this.surveillantDraft[epreuveId] ?? []);
    checked ? current.add(userId) : current.delete(userId);
    this.surveillantDraft[epreuveId] = [...current];
  }

  async saveSurveillants(epreuve: any): Promise<void> {
    await this.performSave(async () => {
      await this.service.setSurveillants(epreuve.id, this.surveillantDraft[epreuve.id] ?? []);
      await this.openExam(this.selected.id, false);
    }, `Surveillants de l’épreuve de ${epreuve.matiere} enregistrés.`);
  }

  // ------------------------------------------------------------ Candidats & salles

  examClasses(): any[] {
    return this.references.classes.filter((classe: any) => String(classe.annee_scolaire_id) === String(this.selected?.annee_scolaire_id)
      && (!this.selected?.niveau_id || !classe.niveau_id || classe.niveau_id === this.selected.niveau_id));
  }

  toggleClass(id: number, checked: boolean): void {
    checked ? this.candidateClassIds.add(id) : this.candidateClassIds.delete(id);
  }

  async addCandidates(): Promise<void> {
    await this.performSave(async () => {
      const response = await this.service.addCandidats(this.selected.id, {classe_ids: [...this.candidateClassIds]});
      this.candidateClassIds.clear();
      await this.openExam(this.selected.id, false);
      this.successMessage = response.message;
    }, 'Candidats ajoutés.');
  }

  async removeCandidate(candidat: any): Promise<void> {
    if (!(await this.confirm('Retirer le candidat', `Retirer ${candidat.nom} de l’examen ?`))) return;
    await this.performSave(async () => {
      await this.service.removeCandidat(candidat.id);
      await this.openExam(this.selected.id, false);
    }, 'Candidat retiré.');
  }

  toggleRoom(id: number, checked: boolean): void {
    this.roomIds = checked ? [...this.roomIds, id] : this.roomIds.filter(roomId => roomId !== id);
  }

  get selectedRoomCapacity(): number {
    return this.references.salles.filter((salle: any) => this.roomIds.includes(salle.id)).reduce((sum: number, salle: any) => sum + salle.capacite, 0);
  }

  async distribute(): Promise<void> {
    await this.performSave(async () => {
      await this.service.distribute(this.selected.id, this.roomIds);
      await this.openExam(this.selected.id, false);
    }, 'Candidats répartis dans les salles.');
  }

  // ------------------------------------------------------------ Notes

  async loadNotes(): Promise<void> {
    this.notesRoster = null;
    if (!this.notesEpreuveId) return;
    await this.load(async () => { this.notesRoster = (await this.service.notes(Number(this.notesEpreuveId))).data; });
  }

  async saveNotes(): Promise<void> {
    await this.performSave(async () => {
      await this.service.saveNotes(Number(this.notesEpreuveId), this.notesRoster.candidats.map((item: any) => ({
        candidat_id: item.candidat_id,
        note: item.absent || item.note === '' || item.note === null ? null : Number(item.note),
        absent: !!item.absent
      })));
      await Promise.all([this.loadNotes(), this.openExam(this.selected.id, false)]);
    }, 'Notes enregistrées.');
  }

  // ------------------------------------------------------------ Résultats

  async deliberate(): Promise<void> {
    if (!(await this.confirm('Délibération', 'Calculer les moyennes, rangs, décisions et mentions de tous les candidats ?'))) return;
    await this.performSave(async () => {
      await this.service.deliberate(this.selected.id);
      await Promise.all([this.openExam(this.selected.id, false), this.loadExams()]);
    }, 'Délibération effectuée.');
  }

  async publish(): Promise<void> {
    if (!(await this.confirm('Publier les résultats', 'Les résultats seront visibles par les familles et l’examen sera verrouillé.'))) return;
    await this.performSave(async () => {
      await this.service.publish(this.selected.id);
      await Promise.all([this.openExam(this.selected.id, false), this.loadExams()]);
    }, 'Résultats publiés.');
  }

  get rankedCandidates(): any[] {
    return [...(this.selected?.candidats ?? [])].sort((a, b) => (a.rang ?? 9999) - (b.rang ?? 9999) || a.nom.localeCompare(b.nom));
  }

  get successRate(): number | null {
    const candidats = this.selected?.candidats?.filter((item: any) => item.decision && item.decision !== 'absent') ?? [];
    if (!candidats.length) return null;
    return Math.round(candidats.filter((item: any) => item.decision === 'admis').length * 1000 / candidats.length) / 10;
  }

  async printResults(): Promise<void> {
    try {
      await this.printer.print(() => {
        const e = (value: unknown) => this.printer.escape(value);
        const rows = this.rankedCandidates.map(item => `<tr><td>${e(item.rang ?? '—')}</td><td>${e(item.numero)}</td><td>${e(item.nom)}</td><td>${e(item.classe)}</td>
          <td class="num">${e(this.formatNumber(item.moyenne))}</td><td>${e(this.decisionLabel(item.decision))}</td><td>${e(item.mention ?? '—')}</td></tr>`).join('');
        return {
          titre: 'Résultats d’examen',
          sousTitre: `${this.selected.libelle} — ${this.selected.annee_scolaire} — seuil d’admission ${this.selected.moyenne_admission}/20`,
          corps: `<p class="muted">Taux de réussite : ${e(this.successRate ?? '—')} %</p>
            <table><thead><tr><th>Rang</th><th>N°</th><th>Candidat</th><th>Classe</th><th class="num">Moyenne</th><th>Décision</th><th>Mention</th></tr></thead><tbody>${rows}</tbody></table>`,
          signature: true
        };
      });
    } catch (error) {
      this.showError(error);
    }
  }

  async printRoomLists(): Promise<void> {
    try {
      await this.printer.print(() => {
        const e = (value: unknown) => this.printer.escape(value);
        const bySalle: Record<string, any[]> = {};
        this.selected.candidats.forEach((item: any) => (bySalle[item.salle || 'Sans salle'] ??= []).push(item));
        const corps = Object.entries(bySalle).map(([salle, items]) => `<h3>${e(salle)} — ${items.length} candidat(s)</h3>
          <table><thead><tr><th>N°</th><th>Candidat</th><th>Matricule</th><th>Classe</th><th>Émargement</th></tr></thead><tbody>
          ${items.map(item => `<tr><td>${e(item.numero)}</td><td>${e(item.nom)}</td><td>${e(item.matricule)}</td><td>${e(item.classe)}</td><td style="width:30%"></td></tr>`).join('')}
          </tbody></table>`).join('');
        return {titre: 'Listes des candidats par salle', sousTitre: `${this.selected.libelle} — ${this.selected.annee_scolaire}`, corps};
      });
    } catch (error) {
      this.showError(error);
    }
  }

  decisionLabel(decision?: string | null): string {
    return ({admis: 'Admis', ajourne: 'Ajourné', absent: 'Absent'} as Record<string, string>)[decision ?? ''] ?? '—';
  }

  decisionTone(decision?: string | null): string {
    return ({admis: 'success', ajourne: 'danger', absent: 'warning'} as Record<string, string>)[decision ?? ''] ?? '';
  }

  statusLabel(statut: string): string {
    return ({planifie: 'Planifié', en_cours: 'En cours', termine: 'Délibéré', publie: 'Publié'} as Record<string, string>)[statut] ?? statut;
  }

  statusTone(statut: string): string {
    return ({planifie: 'info', en_cours: 'warning', termine: 'orange', publie: 'success'} as Record<string, string>)[statut] ?? '';
  }

  private async confirm(title: string, text: string): Promise<boolean> {
    const result = await Swal.fire({title, text, icon: 'question', showCancelButton: true, confirmButtonText: 'Oui', cancelButtonText: 'Non'});
    return result.isConfirmed;
  }

  private emptyExam(anneeId = ''): any {
    return {id: undefined, annee_scolaire_id: anneeId, niveau_id: '', libelle: '', type: 'examen_blanc', date_debut: '', date_fin: '', moyenne_admission: 10, description: '', statut: 'planifie'};
  }

  private emptyEpreuve(): any {
    return {id: undefined, matiere_id: '', date_epreuve: '', heure_debut: '08:00', heure_fin: '10:00', coefficient: 1, bareme: 20};
  }
}
