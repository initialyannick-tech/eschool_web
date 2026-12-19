import {inject, Injectable} from '@angular/core';
import {Etablissement, EtablissementService} from './etablissement.service';

export interface PrintableDocument {
  titre: string;
  /** Contenu HTML déjà échappé (utiliser escape()). */
  corps: string;
  sousTitre?: string;
  reference?: string;
  /** Affiche le bloc signature / cachet en bas du document. */
  signature?: boolean;
  /** Orientation de la page imprimée. */
  paysage?: boolean;
  /** Styles CSS additionnels propres au document. */
  styles?: string;
  /** Masque l'en-tête établissement (ex. carte scolaire). */
  sansEntete?: boolean;
}

/**
 * Génère les documents imprimables (attestations, cartes, bulletins, rapports)
 * selon le même principe que le reçu de paiement : une fenêtre prête à
 * « Imprimer / Enregistrer en PDF », alimentée par les informations de l'établissement.
 */
@Injectable({
  providedIn: 'root'
})
export class DocumentPrintService {
  private readonly etablissementService = inject(EtablissementService);

  escape(value: unknown): string {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[char] as string));
  }

  formatDate(value?: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    return isNaN(date.getTime()) ? value : date.toLocaleDateString('fr-FR', {day: '2-digit', month: 'long', year: 'numeric'});
  }

  /**
   * Ouvre la fenêtre d'impression. La fenêtre est ouverte avant tout appel
   * asynchrone pour ne pas être bloquée par le navigateur.
   */
  async print(build: (etablissement: Etablissement) => Promise<PrintableDocument> | PrintableDocument): Promise<void> {
    const windowRef = window.open('', '_blank');
    if (!windowRef) {
      throw {error: {message: 'Autorisez les fenêtres contextuelles pour imprimer le document.'}};
    }
    try {
      const etablissement = await this.etablissementService.get();
      const doc = await build(etablissement);
      windowRef.document.write(this.render(etablissement, doc));
      windowRef.document.close();
    } catch (error) {
      windowRef.close();
      throw error;
    }
  }

  render(etablissement: Etablissement, doc: PrintableDocument): string {
    const e = (value: unknown) => this.escape(value);
    const adresse = [etablissement.adresse, etablissement.ville, etablissement.pays].filter(Boolean).join(', ');
    const contacts = [etablissement.telephone, etablissement.email, etablissement.site_web].filter(Boolean).join(' · ');
    const header = doc.sansEntete ? '' : `
      <header class="doc-header">
        ${etablissement.logo ? `<img class="doc-logo" src="${etablissement.logo}" alt="Logo">` : ''}
        <div class="doc-school">
          <h1>${e(etablissement.nom)}</h1>
          ${etablissement.devise ? `<p class="doc-motto">${e(etablissement.devise)}</p>` : ''}
          ${adresse ? `<p>${e(adresse)}</p>` : ''}
          ${contacts ? `<p>${e(contacts)}</p>` : ''}
          ${etablissement.informations_administratives ? `<p>${e(etablissement.informations_administratives)}</p>` : ''}
        </div>
        ${doc.reference ? `<strong class="doc-ref">${e(doc.reference)}</strong>` : ''}
      </header>
      <div class="doc-title"><h2>${e(doc.titre)}</h2>${doc.sousTitre ? `<p>${e(doc.sousTitre)}</p>` : ''}</div>`;
    const signature = doc.signature ? `
      <footer class="doc-signature">
        <p>Fait à ${e(etablissement.ville || '__________')}, le ${e(new Date().toLocaleDateString('fr-FR'))}</p>
        <p><strong>${e(etablissement.directeur || 'Le Directeur / La Directrice')}</strong></p>
        <p class="doc-stamp">Signature et cachet</p>
      </footer>` : '';
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${e(doc.titre)}</title>
      <style>
        @page { size: A4 ${doc.paysage ? 'landscape' : 'portrait'}; margin: 14mm; }
        body{font:13px Arial,sans-serif;color:#17252d;margin:28px;background:#fff}
        .doc{max-width:${doc.paysage ? '1040px' : '760px'};margin:auto}
        .doc-header{display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:3px solid #087354}
        .doc-logo{width:72px;height:72px;object-fit:contain}
        .doc-school{flex:1}.doc-school h1{margin:0;color:#07543f;font-size:20px}
        .doc-school p{margin:2px 0;color:#52616a;font-size:11px}.doc-motto{font-style:italic;color:#9a7200 !important}
        .doc-ref{padding:6px 10px;border:1px solid #dce5e1;border-radius:6px;font-size:12px}
        .doc-title{margin:22px 0 18px;text-align:center}.doc-title h2{margin:0;font-size:19px;letter-spacing:.04em;text-transform:uppercase}
        .doc-title p{margin:5px 0 0;color:#52616a}
        table{width:100%;border-collapse:collapse;margin:10px 0}th,td{padding:7px 8px;border:1px solid #dce5e1;text-align:left;font-size:12px}
        th{background:#f2f6f4;color:#40524a;font-size:11px;text-transform:uppercase}.num{text-align:right}
        .row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee}
        .muted{color:#697981}.lead{font-size:14px;line-height:1.7}
        .doc-signature{margin-top:42px;text-align:right}.doc-signature p{margin:4px 0}.doc-stamp{margin-top:56px !important;color:#697981}
        .print{margin-top:24px;padding:10px 18px;background:#07543f;color:#fff;border:0;border-radius:6px;cursor:pointer}
        @media print{.print{display:none}body{margin:0}}
        ${doc.styles ?? ''}
      </style></head><body><main class="doc">${header}${doc.corps}${signature}
      <button class="print" onclick="window.print()">Imprimer / Enregistrer en PDF</button></main></body></html>`;
  }
}
