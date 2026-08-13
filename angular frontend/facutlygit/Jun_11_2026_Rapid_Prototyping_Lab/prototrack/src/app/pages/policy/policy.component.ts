import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-policy',
  standalone: true,
  imports: [
    RouterModule
  ],
  templateUrl: './policy.component.html',
  styleUrl: './policy.component.css'
})
export class PolicyComponent {

  constructor(
    private router: Router
  ) {}

  agreeAndGoBack(): void {
    this.router.navigate(['/login']);
  }
}