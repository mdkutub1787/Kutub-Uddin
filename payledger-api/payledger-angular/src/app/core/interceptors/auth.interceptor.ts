import { HttpBackend, HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, finalize, map, shareReplay, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, AuthResponse } from '../models/payledger.models';
import { AuthStore } from '../services/auth.store';

const PUBLIC_AUTH_PATHS = [
  '/auth/check-username',
  '/auth/register',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/login',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

let refreshInFlight$: Observable<string> | null = null;

function isPublicAuthUrl(url: string): boolean {
  return PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const httpBackend = inject(HttpBackend);
  const bypassHttp = new HttpClient(httpBackend);

  const isPublic = isPublicAuthUrl(req.url);
  const accessToken = authStore.getAccessToken();

  const outgoingReq =
    !isPublic && accessToken
      ? req.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })
      : req;

  return next(outgoingReq).pipe(
    catchError((err: unknown) => {
      if (
        !(err instanceof HttpErrorResponse) ||
        err.status !== 401 ||
        isPublic ||
        req.headers.has('X-Retry-After-Refresh')
      ) {
        return throwError(() => err);
      }

      const refreshToken = authStore.getRefreshToken();
      if (!refreshToken) {
        authStore.clearSession(true);
        return throwError(() => err);
      }

      if (!refreshInFlight$) {
        refreshInFlight$ = bypassHttp
          .post<ApiResponse<AuthResponse>>(`${environment.apiBaseUrl}/auth/refresh`, { refreshToken })
          .pipe(
            map((res) => {
              const payload = res.data;
              if (!payload?.accessToken || !payload?.refreshToken) {
                throw new Error('Invalid refresh response');
              }
              authStore.setTokens(payload.accessToken, payload.refreshToken);
              return payload.accessToken;
            }),
            shareReplay(1),
            finalize(() => {
              refreshInFlight$ = null;
            })
          );
      }

      return refreshInFlight$.pipe(
        switchMap((newToken) =>
          next(
            req.clone({
              setHeaders: {
                Authorization: `Bearer ${newToken}`,
                'X-Retry-After-Refresh': '1',
              },
            })
          )
        ),
        catchError((refreshErr) => {
          authStore.clearSession(true);
          return throwError(() => refreshErr);
        })
      );
    })
  );
};
