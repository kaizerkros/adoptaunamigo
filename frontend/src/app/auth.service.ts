import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, map, shareReplay, tap, throwError } from 'rxjs';

import { ApiService } from './api.service';
import { UserSession } from './pet.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private refreshing: Observable<UserSession> | null = null;
  readonly session = signal<UserSession | null>(this.readSession());

  login(email: string, password: string): Observable<UserSession> {
    return this.api.login(email, password).pipe(tap((session) => this.saveSession(session)));
  }

  refresh(): Observable<UserSession> {
    if (this.refreshing) return this.refreshing;
    const current = this.session();
    if (!current) return throwError(() => new Error('No hay una sesión activa.'));
    this.refreshing = this.api.refreshToken(current.refresh).pipe(
      map((tokens) => ({
        ...current,
        access: tokens.access,
        refresh: tokens.refresh ?? current.refresh,
      })),
      tap((session) => this.saveSession(session)),
      finalize(() => {
        this.refreshing = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshing;
  }

  logout(): void {
    this.session.set(null);
    window.sessionStorage.removeItem('adopta-session');
  }

  accessToken(): string | null {
    return this.session()?.access ?? null;
  }

  private saveSession(session: UserSession): void {
    this.session.set(session);
    window.sessionStorage.setItem('adopta-session', JSON.stringify(session));
  }

  private readSession(): UserSession | null {
    const saved = window.sessionStorage.getItem('adopta-session');
    if (!saved) return null;
    try {
      return JSON.parse(saved) as UserSession;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      window.sessionStorage.removeItem('adopta-session');
      return null;
    }
  }
}
