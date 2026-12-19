import {inject, Injectable} from '@angular/core';
import {DocumentPrintService} from '../../../core/services/document-print.service';
import {qrCodeSvg} from '../../../shared/utils/qr-code';

export type AttestationType =
  'preinscription' | 'inscription' | 'scolarite' | 'certificat_scolarite' | 'frequentation' | 'radiation';

export interface AttestationData {
  eleve: {nom: string; prenom: string; matricule?: string | null; sexe?: string | null; date_naissance?: string | null; lieu_naissance?: string | null; nationalite?: string | null};
  annee_scolaire?: string | null;
  classe?: string | null;
  numero?: string | null;
  date_inscription?: string | null;
  classe_souhaitee?: string | null;
  absences?: number | null;
  date_radiation?: string | null;
  motif?: string | null;
}

/**
 * Attestations et certificats (§6.7) générés à partir de modèles,
 * avec les informations de l'établissement (§4.1).
 */
@Injectable({
  providedIn: 'root'
})
export class DocumentScolaireService {
  private readonly printer = inject(DocumentPrintService);

  readonly types: {value: AttestationType; label: string}[] = [
    {value: 'preinscription', label: 'Attestation de préinscription'},
    {value: 'inscription', label: 'Attestation d’inscription'},
    {value: 'scolarite', label: 'Attestation de scolarité'},
    {value: 'certificat_scolarite', label: 'Certificat de scolarité'},
    {value: 'frequentation', label: 'Certificat de fréquentation'},
    {value: 'radiation', label: 'Certificat de radiation'}
  ];

  private isCertificate(type: AttestationType): boolean {
    return type === 'certificat_scolarite' || type === 'frequentation' || type === 'radiation';
  }

  label(type: AttestationType): string {
    return this.types.find(item => item.value === type)?.label ?? 'Attestation';
  }

  print(type: AttestationType, data: AttestationData): Promise<void> {
    return this.printer.print(etablissement => {
      const e = (value: unknown) => this.printer.escape(value);
      const feminin = data.eleve.sexe === 'feminin';
      const ne = feminin ? 'née' : 'né';
      const inscrit = feminin ? 'inscrite' : 'inscrit';
      const directeur = e(etablissement.directeur || 'Le Directeur / La Directrice');
      const identite = `<strong>${e(data.eleve.nom?.toUpperCase())} ${e(data.eleve.prenom)}</strong>`
        + (data.eleve.date_naissance ? `, ${ne} le <strong>${e(this.printer.formatDate(data.eleve.date_naissance))}</strong>` : '')
        + (data.eleve.lieu_naissance ? ` à <strong>${e(data.eleve.lieu_naissance)}</strong>` : '')
        + (data.eleve.nationalite ? `, de nationalité ${e(data.eleve.nationalite)}` : '')
        + (data.eleve.matricule ? `, matricule <strong>${e(data.eleve.matricule)}</strong>` : '');
      const annee = `<strong>${e(data.annee_scolaire || '—')}</strong>`;
      const classe = `<strong>${e(data.classe || '—')}</strong>`;
      const etab = `<strong>${e(etablissement.nom)}</strong>`;

      const paragraphs: Record<AttestationType, string> = {
        preinscription: `Je soussigné(e), ${directeur}, atteste que l’élève ${identite} a fait l’objet d’une préinscription
          dans notre établissement ${etab} pour l’année scolaire ${annee}${data.classe_souhaitee ? `, en classe de <strong>${e(data.classe_souhaitee)}</strong> (souhaitée)` : ''}.
          <br><br><em>La présente attestation ne vaut pas inscription définitive : celle-ci reste soumise à la validation du dossier et à l’affectation dans une classe.</em>`,
        inscription: `Je soussigné(e), ${directeur}, atteste que l’élève ${identite} est régulièrement ${inscrit} dans notre établissement ${etab}
          en classe de ${classe} pour l’année scolaire ${annee}${data.date_inscription ? `, depuis le ${e(this.printer.formatDate(data.date_inscription))}` : ''}.`,
        scolarite: `Je soussigné(e), ${directeur}, atteste que l’élève ${identite} est scolarisé${feminin ? 'e' : ''} dans notre établissement ${etab}
          en classe de ${classe} au titre de l’année scolaire ${annee}.`,
        certificat_scolarite: `Je soussigné(e), ${directeur}, certifie que l’élève ${identite} est ${inscrit} et suit régulièrement les cours
          dans notre établissement ${etab}, en classe de ${classe}, pour l’année scolaire ${annee}.`,
        frequentation: `Je soussigné(e), ${directeur}, certifie que l’élève ${identite}, ${inscrit} en classe de ${classe} pour l’année scolaire ${annee},
          fréquente assidûment notre établissement ${etab}${data.absences !== null && data.absences !== undefined ? ` (${e(data.absences)} absence(s) enregistrée(s) à ce jour)` : ''}.`,
        radiation: `Je soussigné(e), ${directeur}, certifie que l’élève ${identite}, précédemment ${inscrit} en classe de ${classe} pour l’année scolaire ${annee},
          a été radié${feminin ? 'e' : ''} des effectifs de notre établissement ${etab} à compter du <strong>${e(this.printer.formatDate(data.date_radiation || new Date().toISOString()))}</strong>.
          ${data.motif ? `<br><br>Motif : ${e(data.motif)}.` : ''} L’élève est libre de tout engagement envers l’établissement.`
      };

      return {
        titre: this.label(type),
        reference: data.numero || undefined,
        corps: `<p class="lead">${paragraphs[type]}</p>
          <p class="lead">En foi de quoi, ${this.isCertificate(type) ? 'le présent certificat est délivré' : 'la présente attestation est délivrée'} pour servir et valoir ce que de droit.</p>`,
        signature: true
      };
    });
  }

  /**
   * Cartes scolaires (§6.6) au format carte bancaire, plusieurs par page A4.
   */
  printCards(cards: any[]): Promise<void> {
    return this.printer.print(etablissement => {
      const e = (value: unknown) => this.printer.escape(value);
      const corps = `<div class="cards">${cards.map(card => `
        <article class="card">
          <header>
            ${etablissement.logo ? `<img src="${etablissement.logo}" alt="">` : ''}
            <div><strong>${e(etablissement.nom)}</strong><span>Carte scolaire ${e(card.annee_scolaire)}</span></div>
          </header>
          <div class="card-body">
            <div class="photo">${card.photo ? `<img src="${card.photo}" alt="">` : '<span>Photo</span>'}</div>
            <dl>
              <dt>Nom</dt><dd>${e(card.nom?.toUpperCase())}</dd>
              <dt>Prénom</dt><dd>${e(card.prenom)}</dd>
              <dt>Classe</dt><dd>${e(card.classe)}</dd>
              <dt>Matricule</dt><dd>${e(card.matricule)}</dd>
            </dl>
            <div class="qr">${qrCodeSvg(card.qr || card.matricule, 74)}</div>
          </div>
          <footer>${e(card.numero_inscription || '')}${etablissement.telephone ? ' · ' + e(etablissement.telephone) : ''}</footer>
        </article>`).join('')}</div>`;
      return {
        titre: 'Cartes scolaires',
        sansEntete: true,
        corps,
        styles: `
          .cards{display:grid;grid-template-columns:repeat(2,85.6mm);gap:6mm;justify-content:center}
          .card{width:85.6mm;height:54mm;box-sizing:border-box;border:1px solid #cfdcd6;border-radius:3mm;overflow:hidden;display:flex;flex-direction:column;page-break-inside:avoid;background:#fff}
          .card header{display:flex;align-items:center;gap:2mm;padding:1.6mm 2.5mm;background:linear-gradient(135deg,#073d2f,#087354);color:#fff}
          .card header img{width:8mm;height:8mm;object-fit:contain;background:#fff;border-radius:1mm}
          .card header strong{display:block;font-size:8.5pt;line-height:1.1}.card header span{font-size:6.5pt;opacity:.9}
          .card-body{flex:1;display:flex;align-items:center;gap:2.5mm;padding:2mm 2.5mm}
          .photo{width:19mm;height:24mm;border:1px solid #dce5e1;border-radius:1.5mm;overflow:hidden;display:grid;place-items:center;color:#a5b4ad;font-size:7pt;flex:0 0 auto}
          .photo img{width:100%;height:100%;object-fit:cover}
          dl{flex:1;margin:0;display:grid;grid-template-columns:auto 1fr;gap:.6mm 2mm;font-size:7pt}
          dt{color:#697981}dd{margin:0;font-weight:700;color:#17252d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
          .qr svg{width:19mm;height:19mm;display:block}
          .card footer{padding:1mm 2.5mm;background:#f2f6f4;color:#52616a;font-size:6pt;text-align:center}
          @media print{body{margin:0}.cards{gap:5mm}}`
      };
    });
  }
}
