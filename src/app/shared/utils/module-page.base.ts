import {Directive, inject} from '@angular/core';
import {AuthService} from '../../core/services/auth.service';

/**
 * Comportements communs aux pages de module à onglets
 * (même logique que la page Finances : permissions, messages, chargements).
 */
@Directive()
export abstract class ModulePageBase<Tab extends string> {
  protected readonly auth = inject(AuthService);
  protected readonly permissions = new Set<string>(this.auth.getPermissions());

  abstract activeTab: Tab;
  isLoading = true;
  isSaving = false;
  errorMessage = '';
  successMessage = '';

  abstract get visibleTabs(): Tab[];

  selectTab(tab: Tab): void {
    this.activeTab = tab;
    this.clearFeedback();
  }

  protected ensureVisibleTab(fallback: Tab): void {
    if (!this.visibleTabs.includes(this.activeTab)) {
      this.activeTab = this.visibleTabs[0] ?? fallback;
    }
  }

  hasPermission(permission: string): boolean {
    return this.permissions.has(permission);
  }

  hasAny(permissions: string[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }

  protected async load(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.showError(error);
    }
  }

  protected async performSave(action: () => Promise<void>, success: string): Promise<boolean> {
    this.clearFeedback();
    this.isSaving = true;
    try {
      await action();
      this.successMessage = success;
      return true;
    } catch (error) {
      this.showError(error);
      return false;
    } finally {
      this.isSaving = false;
    }
  }

  protected clearFeedback(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  protected showError(error: any): void {
    const validationErrors = error?.error?.errors;
    const firstValidationError = validationErrors ? Object.values(validationErrors).flat()[0] : null;
    this.errorMessage = String(firstValidationError || error?.error?.message || 'Une erreur est survenue.');
  }

  formatMoney(value: number | string | null | undefined): string {
    return new Intl.NumberFormat('fr-FR').format(Number(value ?? 0));
  }

  formatNumber(value: number | string | null | undefined, digits = 2): string {
    if (value === null || value === undefined || value === '') return '—';
    return new Intl.NumberFormat('fr-FR', {maximumFractionDigits: digits}).format(Number(value));
  }

  today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  /** Transforme '' en null et les identifiants en nombres avant envoi à l'API. */
  protected cleanPayload<T extends Record<string, any>>(payload: T, numericKeys: string[] = []): Record<string, any> {
    const result: Record<string, any> = {};
    Object.entries(payload).forEach(([key, value]) => {
      if (value === '' || value === undefined) {
        result[key] = null;
      } else if (numericKeys.includes(key)) {
        result[key] = Number(value);
      } else {
        result[key] = value;
      }
    });
    return result;
  }
}
