import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UserService } from '../../../core/services/user.service';
import { ResetPasswordRequest } from '../../../core/models/user';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent {
  activeTab: 'overview' | 'security' = 'overview';

  // Password fields
  currentPwd = '';
  newPwd = '';
  confirmPwd = '';

  // Validation errors
  errors: { currentPwd?: string; newPwd?: string; confirmPwd?: string } = {};

  // Toast notifications
  showToast = false;
  toastMessage = '';

  constructor(private userService: UserService) {}

  setTab(tab: 'overview' | 'security') {
    this.activeTab = tab;
  }

  updatePassword() {
    this.errors = {};
    let isValid = true;

    // Check empty fields
    if (!this.currentPwd.trim()) {
      this.errors.currentPwd = 'This field is required';
      isValid = false;
    }
    if (!this.newPwd.trim()) {
      this.errors.newPwd = 'This field is required';
      isValid = false;
    }
    if (!this.confirmPwd.trim()) {
      this.errors.confirmPwd = 'This field is required';
      isValid = false;
    }

    if (!isValid) return;

    // Length check
    if (this.newPwd.length < 8) {
      this.errors.newPwd = 'Password must be at least 8 characters';
      isValid = false;
    }

    // Match check
    if (this.newPwd !== this.confirmPwd) {
      this.errors.confirmPwd = 'Passwords do not match';
      isValid = false;
    }

    if (!isValid) return;

    const userId = Number(localStorage.getItem('userId') || '1');
    const payload: ResetPasswordRequest = {
      oldPassword: this.currentPwd,
      newPassword: this.newPwd,
      confirmPassword: this.confirmPwd
    };

    this.userService.changePassword(userId, payload).subscribe({
      next: (res: string) => {
        if (res && res !== 'Password reset successfully') {
          if (res.toLowerCase().includes('old password')) {
            this.errors.currentPwd = res;
          } else if (res.toLowerCase().includes('match')) {
            this.errors.confirmPwd = res;
          } else {
            this.errors.newPwd = res;
          }
          return;
        }

        // Success
        this.displayToast('Password updated successfully!');
        this.currentPwd = '';
        this.newPwd = '';
        this.confirmPwd = '';
      },
      error: (err) => {
        console.error('Failed to change password:', err);
        const errorMsg = err.error?.message || err.error || 'Failed to update password.';
        this.errors.currentPwd = errorMsg;
      }
    });
  }

  displayToast(msg: string) {
    this.toastMessage = msg;
    this.showToast = true;
    setTimeout(() => {
      this.showToast = false;
    }, 3500);
  }
}
