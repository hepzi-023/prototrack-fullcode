import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
  user: any = null;
  avatarSrc: string = 'assets/images/OIP.webp';

  // Password Modal state
  isPasswordModalOpen: boolean = false;
  isSuccessModalOpen: boolean = false;

  // Password field values
  currentPwd: string = '';
  newPwd: string = '';
  confirmPwd: string = '';

  // Password visibility toggles
  showCurrentPwd: boolean = false;
  showNewPwd: boolean = false;
  showConfirmPwd: boolean = false;

  // Validation errors
  errors: { currentPwd?: string; newPwd?: string; confirmPwd?: string } = {};

  constructor(private userService: UserService) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    const userId = parseInt(localStorage.getItem('userId') || '1');
    this.userService.getUserById(userId).subscribe({
      next: (data: any) => {
        this.user = data;
        if (data.profileImage) {
          // If the profile image is stored as a byte array (sent as a Base64 string from backend)
          this.avatarSrc = data.profileImage.startsWith('data:') ? data.profileImage : `data:image/png;base64,${data.profileImage}`;
        }
      },
      error: (err: any) => console.error('Failed to load profile:', err)
    });
  }

  openPasswordModal() {
    this.isPasswordModalOpen = true;
    this.resetModal();
  }

  closePasswordModal() {
    this.isPasswordModalOpen = false;
    this.resetModal();
  }

  resetModal() {
    this.currentPwd = '';
    this.newPwd = '';
    this.confirmPwd = '';
    this.errors = {};
    this.showCurrentPwd = false;
    this.showNewPwd = false;
    this.showConfirmPwd = false;
  }

  submitPasswordChange() {
    this.errors = {};
    let isValid = true;

    // Rule 1: Empty fields
    if (!this.currentPwd.trim()) {
      this.errors.currentPwd = 'Current password is required.';
      isValid = false;
    }
    if (!this.newPwd.trim()) {
      this.errors.newPwd = 'New password is required.';
      isValid = false;
    }
    if (!this.confirmPwd.trim()) {
      this.errors.confirmPwd = 'Please confirm your new password.';
      isValid = false;
    }
    if (!isValid) return;

    // Rule 2: Complexity (min 8 chars, uppercase, lowercase, number)
    const pwdRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d\W]{8,}$/;
    if (!pwdRegex.test(this.newPwd)) {
      this.errors.newPwd = 'Password must be at least 8 characters, include an uppercase letter, a lowercase letter, and a number.';
      return;
    }

    // Rule 3: Passwords match
    if (this.newPwd !== this.confirmPwd) {
      this.errors.confirmPwd = 'Passwords do not match.';
      return;
    }

    // Rule 4: New != current
    if (this.newPwd === this.currentPwd) {
      this.errors.newPwd = 'New password cannot be the same as the current password.';
      return;
    }

    const payload = {
      oldPassword: this.currentPwd,
      newPassword: this.newPwd,
      confirmPassword: this.confirmPwd
    };

    const userId = parseInt(localStorage.getItem('userId') || '1');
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

        this.closePasswordModal();
        this.isSuccessModalOpen = true;
      },
      error: (err) => {
        console.error('Failed to change password:', err);
        const errorMsg = err.error?.message || err.error || 'Failed to update password. Verify current password.';
        this.errors.currentPwd = errorMsg;
      }
    });
  }

  onPhotoChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      // File size validation (max 5 MB input limit)
      if (file.size > 5 * 1024 * 1024) {
        alert('Please select an image file smaller than 5 MB.');
        input.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = (e: any) => {
        const img = new Image();
        img.onload = () => {
          // Canvas resize to max 200x200 thumbnail
          const maxDimension = 200;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxDimension) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            }
          } else {
            if (height > maxDimension) {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            alert('Unable to process image.');
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
          const base64String = compressedDataUrl.split(',')[1];

          // Prepare updated user payload with compressed base64 thumbnail
          const updatedUser = {
            ...this.user,
            profileImage: base64String
          };

          const userId = parseInt(localStorage.getItem('userId') || '1');
          this.userService.updateUser(userId, updatedUser).subscribe({
            next: () => {
              this.avatarSrc = compressedDataUrl;
              alert('Profile picture updated successfully!');
            },
            error: (err) => {
              console.error('Failed to upload profile image:', err);
              alert('Failed to update profile picture.');
            }
          });
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }
}
