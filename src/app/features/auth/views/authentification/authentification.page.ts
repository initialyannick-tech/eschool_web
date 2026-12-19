import {Component, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ApiService} from '../../../../core/services/api.service';
import {CookieService} from '../../../../core/services/cookie.service';

@Component({
  selector: 'app-authentification',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './authentification.page.html',
  styleUrls: ['./authentification.page.scss']
})
export class AuthentificationPage {
  isSubmit: boolean = false;
  mode: 'login' | 'forgot' | 'reset' = 'login';
  statusMessage = '';
  errorMessage = '';
  loginForm!: FormGroup;
  forgotForm!: FormGroup;
  resetForm!: FormGroup;

  apiService = inject(ApiService)
  cookieService = inject(CookieService)

  ngOnInit() {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required])
    });
    this.forgotForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email])
    });
    this.resetForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      token: new FormControl('', [Validators.required]),
      password: new FormControl('', [Validators.required, Validators.minLength(8)]),
      password_confirmation: new FormControl('', [Validators.required])
    });

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('reset_token');
      const email = params.get('email');
      if (token && email) {
        this.mode = 'reset';
        this.resetForm.patchValue({token, email});
      }
    }
  }

  showForgotPassword(): void {
    this.errorMessage = '';
    this.statusMessage = '';
    this.forgotForm.patchValue({email: this.loginForm.get('email')?.value ?? ''});
    this.mode = 'forgot';
  }

  backToLogin(): void {
    this.errorMessage = '';
    this.statusMessage = '';
    this.mode = 'login';
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }

  requestPasswordReset(): void {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }
    this.isSubmit = true;
    this.errorMessage = '';
    this.apiService.post('auth/password/forgot', this.forgotForm.value).then((response: any) => {
      this.statusMessage = response.message;
    }).catch((error: any) => {
      this.errorMessage = error?.error?.message ?? 'Impossible de traiter la demande. Réessayez.';
    }).finally(() => {
      this.isSubmit = false;
    });
  }

  resetPassword(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    this.isSubmit = true;
    this.errorMessage = '';
    this.apiService.post('auth/password/reset', this.resetForm.value).then((response: any) => {
      this.statusMessage = response.message;
      this.mode = 'login';
      this.loginForm.patchValue({email: this.resetForm.get('email')?.value, password: ''});
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }).catch((error: any) => {
      this.errorMessage = error?.error?.message ?? 'Impossible de réinitialiser le mot de passe. Réessayez.';
    }).finally(() => {
      this.isSubmit = false;
    });
  }

  login() {
    if (this.loginForm.valid) {
      this.isSubmit = true;
      this.errorMessage = '';
      this.apiService.post('auth/login', this.loginForm.value).then((data: any) => {
        if (data.success) {
          const sessionDays = Number(data.data.expires_in_minutes ?? 720) / 1440;
          this.cookieService.setCookie('token', data.data.token, sessionDays);
          this.cookieService.setCookie('userConnected', data.data.user, sessionDays);

          if (typeof window !== 'undefined') {
            sessionStorage.setItem('permissions', JSON.stringify(data.data.permissions ?? []));
          }

          window.location.href = '/dashboard';
        } else {
          this.isSubmit = false;
          this.errorMessage = data.message;
        }
      }).catch((error: any) => {
        this.isSubmit = false;
        this.errorMessage = error?.error?.message ?? 'Échec de la connexion. Vérifiez vos identifiants.';
      })

    } else {
      this.loginForm.markAllAsTouched();
    }
  }

  isLoading() {
    return false;
  }

  // Dans votre composant Login

  togglePasswordVisibility() {
    const passwordInput = document.querySelector('input[formControlName="password"]') as HTMLInputElement;
    if (passwordInput) {
      passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
    }
  }
}
