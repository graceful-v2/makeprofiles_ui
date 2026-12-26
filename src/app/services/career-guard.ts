import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const CareerGuard: CanActivateFn = () => {
  const router = inject(Router);
  return sessionStorage.getItem('token') && sessionStorage.getItem('userId')
    ? true : router.createUrlTree(['/login']);
};
