import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate {

  constructor(private router: Router) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    
    if (token && role) {
      // Check if route is restricted by role
      const expectedRoles = route.data['roles'] as Array<string>;
      
      if (expectedRoles && expectedRoles.length > 0) {
        // If current user role is not in the expected roles, redirect to unauthorized or home
        if (!expectedRoles.includes(role)) {
          this.router.navigate(['/unauthorized']);
          return false;
        }
      }
      
      return true;
    }

    // Not logged in, redirect to login page with the return url
    this.router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }
}
