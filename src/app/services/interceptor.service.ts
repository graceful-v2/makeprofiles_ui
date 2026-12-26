import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { catchError, Observable, throwError } from 'rxjs';
import { IS_APPLY_JOB_REQUEST, IS_GLOBAL_REQUEST } from './api.service';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root',
})
export class InterceptorService implements HttpInterceptor {
  constructor(private router: Router) { }

  intercept(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    if (
      request.url.includes('/login') ||
      request.url.includes('/google-login') ||
      request.url.includes('/user/create') ||
      request.url.includes('/forgot-password/users') ||
      request.url.includes('/forgot-password/verify-otp') ||
      request.url.includes('/forgot-password/update-password') ||
      request.url.includes('/value-sets/search-by-code') ||
      request.url.includes('/cities') ||
      request.url.includes('/cities/retrive-cities') ||
      request.url.includes('/open-ai/get-details') ||
      request.url.includes('/resume-ai/upload-resume') ||
      request.url.includes('/user/create-by-resume') ||
      request.url.includes('/open-ai/get-details-login') ||
      request.url.includes('/resume-ai/upload-ai-resume') ||
      request.url.includes('/candidate/check_mobile') ||
      request.url.includes('/job-category') ||
      request.url.includes('/content/get-suggested-skills') ||
      request.url.includes('/templates/get-all') ||
      request.url.includes('/forgot-password/update-user')


    ) {
      console.log('Skipping interceptor for login request');
      return next.handle(request);
    }
    const token = sessionStorage.getItem("token");
    const outgoing = token && token !== "undefined"
      ? request.clone({setHeaders: {Authorization: "Bearer " + token}})
      : request;
    return next.handle(outgoing).pipe(catchError(error => {
      if (error.status === 401) {
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("userId");
        sessionStorage.removeItem("userName");
        void this.router.navigate([this.router.url.includes("/mob-") ? "/mob-login" : "/login"]);
      }
      return throwError(() => error);
    }));
  }
}
