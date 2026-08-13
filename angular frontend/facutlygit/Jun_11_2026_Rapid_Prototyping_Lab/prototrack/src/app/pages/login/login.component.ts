import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {

  loginForm: FormGroup;
  loading = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {

    this.loginForm = this.fb.group({
      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],
      password: [
        '',
        Validators.required
      ],
      terms: [
        false,
        Validators.requiredTrue
      ]
    });

  }

  login(): void {

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const payload = {
      email: this.loginForm.value.email,
      password: this.loginForm.value.password
    };

    console.log('Sending Login Request:', payload);

    this.authService.login(payload).subscribe({

      next: (response: any) => {

        this.loading = false;

        console.log('Login Success:', response);

        const token =
          response.token ||
          response.accessToken ||
          response.jwt;

        const role =
          response.role ||
          response.userRole ||
          response.roleName;

        const userId =
          response.userId ||
          response.id;

        const name =
          response.name ||
          response.userName ||
          response.fullName;

        const email =
          response.email ||
          this.loginForm.value.email;

        if (token) {
          localStorage.setItem(
            'token',
            token
          );
        }

        if (role) {
          localStorage.setItem(
            'role',
            role
          );
        }

        if (
          userId !== undefined &&
          userId !== null
        ) {
          localStorage.setItem(
            'userId',
            userId.toString()
          );
        }

        if (name) {
          localStorage.setItem(
            'name',
            name
          );
        }

        if (email) {
          localStorage.setItem(
            'email',
            email
          );
        }

        alert('Login Successful');

        this.navigateByRole(role);

      },

      error: (error) => {

        this.loading = false;

        console.error(
          'Login Error:',
          error
        );

        if (error.status === 0) {

          this.errorMessage =
            'Cannot connect to server. Please make sure Spring Boot is running.';

        } else if (error.status === 401) {

          this.errorMessage =
            'Invalid Email or Password';

        } else if (error.status === 403) {

          this.errorMessage =
            'Access Denied';

        } else {

          this.errorMessage =
            'Login Failed. Please try again.';

        }

      }

    });

  }

  private navigateByRole(role: string): void {

    if (!role) {
      this.errorMessage = 'Role not found in login response.';
      return;
    }

    const normalizedRole = role
      .toLowerCase()
      .trim();

    switch (normalizedRole) {

      case 'admin':
        this.router.navigate([
          '/admin/dashboard'
        ]);
        break;

      case 'senior faculty':
      case 'senior_faculty':
      case 'seniorfaculty':
        this.router.navigate([
          '/senior-faculty/senior-dashboard'
        ]);
        break;

      case 'technical faculty':
      case 'technical_faculty':
      case 'technicalfaculty':
      case 'faculty':
        this.router.navigate([
          '/faculty/enquiries'
        ]);
        break;

      case 'lab incharge':
      case 'lab_incharge':
      case 'labincharge':
        this.router.navigate([
          '/lab-incharge/dashboard'
        ]);
        break;

      case 'trainee':
        this.router.navigate([
          '/student/dashboard'
        ]);
        break;

      case 'student':
      case 'user':
        this.router.navigate([
          '/student/dashboard'
        ]);
        break;

      default:
        console.warn(
          'Unknown role:',
          role
        );

        this.errorMessage =
          'Role not configured.';
        break;

    }

  }

}