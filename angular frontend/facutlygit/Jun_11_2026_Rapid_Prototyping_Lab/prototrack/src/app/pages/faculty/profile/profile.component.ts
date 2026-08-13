// import { Component, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormsModule } from '@angular/forms';
// import { RouterModule } from '@angular/router';

// interface FacultyProfile {
//   name: string;
//   email: string;
//   phone: string;
//   role: string;
//   facultyId: string;
//   password: string;
//   avatar?: string;         // base64 data url
//   lastPasswordChanged?: string;
// }

// @Component({
//   selector: 'app-profile',
//   standalone: true,
//   imports: [CommonModule, FormsModule, RouterModule],
//   templateUrl: './profile.component.html',
//   styleUrl: './profile.component.css'
// })
// export class ProfileComponent implements OnInit {

//   profile: FacultyProfile = this.defaultProfile();

//   // edit modal
//   showEditModal = false;
//   editModel: Partial<FacultyProfile> = {};

//   // password modal
//   showPwdModal = false;
//   currentPwd = '';
//   newPwd = '';
//   confirmPwd = '';
//   pwdError = '';

//   toastMsg = '';

//   ngOnInit(): void {
//     this.loadProfile();
//   }

//   private defaultProfile(): FacultyProfile {
//     return {
//       name: localStorage.getItem('name') || 'Dr. Faculty Name',
//       email: 'faculty@ilp.edu',
//       phone: '+91 98765 43210',
//       role: localStorage.getItem('role') || 'Technical Faculty',
//       facultyId: 'FAC-2025-01',
//       password: 'Password123',
//       lastPasswordChanged: '08 July 2026'
//     };
//   }

//   loadProfile(): void {
//     const raw = localStorage.getItem('facultyProfile');
//     if (raw) {
//       this.profile = { ...this.defaultProfile(), ...JSON.parse(raw) };
//     } else {
//       this.saveProfile();  // seed storage
//     }
//   }

//   private saveProfile(): void {
//     localStorage.setItem('facultyProfile', JSON.stringify(this.profile));
//   }

//   get avatarLetter(): string {
//     return (this.profile.name || 'F').charAt(0).toUpperCase();
//   }

//   // ---------------- Photo upload ----------------

//   onPhotoSelected(event: Event): void {
//     const input = event.target as HTMLInputElement;
//     if (!input.files || !input.files[0]) return;

//     const reader = new FileReader();
//     reader.onload = (e) => {
//       this.profile.avatar = e.target?.result as string;
//       this.saveProfile();
//     };
//     reader.readAsDataURL(input.files[0]);
//   }

//   // ---------------- Edit details ----------------

//   openEdit(): void {
//     this.editModel = {
//       name: this.profile.name,
//       email: this.profile.email,
//       phone: this.profile.phone
//     };
//     this.showEditModal = true;
//   }

//   closeEdit(): void {
//     this.showEditModal = false;
//   }

//   saveEdit(): void {
//     this.profile.name = (this.editModel.name || '').trim() || this.profile.name;
//     this.profile.email = (this.editModel.email || '').trim() || this.profile.email;
//     this.profile.phone = (this.editModel.phone || '').trim() || this.profile.phone;

//     this.saveProfile();
//     localStorage.setItem('name', this.profile.name);
//     this.showEditModal = false;
//     this.showToast('Profile updated successfully');
//   }

//   // ---------------- Change password ----------------

//   openPwd(): void {
//     this.currentPwd = '';
//     this.newPwd = '';
//     this.confirmPwd = '';
//     this.pwdError = '';
//     this.showPwdModal = true;
//   }

//   closePwd(): void {
//     this.showPwdModal = false;
//   }

//   savePwd(): void {
//     this.pwdError = '';

//     if (this.currentPwd !== this.profile.password) {
//       this.pwdError = 'Current password is incorrect.';
//       return;
//     }
//     if (this.newPwd.length < 6) {
//       this.pwdError = 'New password must be at least 6 characters.';
//       return;
//     }
//     if (this.newPwd !== this.confirmPwd) {
//       this.pwdError = 'Passwords do not match.';
//       return;
//     }

//     this.profile.password = this.newPwd;
//     this.profile.lastPasswordChanged = new Date().toLocaleDateString('en-IN', {
//       day: '2-digit', month: 'long', year: 'numeric'
//     });
//     this.saveProfile();
//     this.showPwdModal = false;
//     this.showToast('Password updated successfully');
//   }

//   // ---------------- Toast ----------------

//   private showToast(msg: string): void {
//     this.toastMsg = msg;
//     setTimeout(() => (this.toastMsg = ''), 2500);
//   }
// }

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { UserService } from '../../../core/services/user.service';
import { User, ResetPasswordRequest } from '../../../core/models/user';

interface FacultyProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  facultyId: string;
  avatar?: string;
  lastPasswordChanged?: string;
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {

  profile: FacultyProfile = {
    name: '',
    email: '',
    phone: '',
    role: '',
    facultyId: ''
  };

  userId!: number;

  // Edit Modal
  showEditModal = false;
  editModel: Partial<FacultyProfile> = {};

  // Password Modal
  showPwdModal = false;
  currentPwd = '';
  newPwd = '';
  confirmPwd = '';
  pwdError = '';

  toastMsg = '';

  constructor(private userService: UserService) {}

  ngOnInit(): void {
    this.userId = Number(localStorage.getItem('userId'));

    if (this.userId) {
      this.loadProfile();
    }
  }

  // ==========================
  // LOAD PROFILE
  // ==========================
  loadProfile(): void {
    this.userService.getUserById(this.userId).subscribe({
      next: (user) => {
        this.profile = {
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.roleName,
          facultyId: user.userId.toString()
        };
      },
      error: (err) => {
        console.error('Error loading profile', err);
        this.showToast('Failed to load profile');
      }
    });
  }

  get avatarLetter(): string {
    return (this.profile.name || 'F').charAt(0).toUpperCase();
  }

  // ==========================
  // EDIT PROFILE
  // ==========================
  openEdit(): void {
    this.editModel = {
      name: this.profile.name,
      email: this.profile.email,
      phone: this.profile.phone
    };

    this.showEditModal = true;
  }

  closeEdit(): void {
    this.showEditModal = false;
  }

  saveEdit(): void {

    const updateData: User = {
      userId: this.userId,
      name: this.editModel.name || this.profile.name,
      email: this.editModel.email || this.profile.email,
      phone: this.editModel.phone || this.profile.phone,
      gender: 'Male',
      status: 'ACTIVE'
    };

    this.userService.updateUser(this.userId, updateData).subscribe({
      next: (res) => {

        this.profile.name = res.name;
        this.profile.email = res.email;
        this.profile.phone = res.phone;

        localStorage.setItem('name', res.name);

        this.showEditModal = false;
        this.showToast('Profile updated successfully');
      },
      error: (err) => {
        console.error(err);
        this.showToast('Failed to update profile');
      }
    });
  }

  // ==========================
  // CHANGE PASSWORD
  // ==========================
  openPwd(): void {
    this.currentPwd = '';
    this.newPwd = '';
    this.confirmPwd = '';
    this.pwdError = '';
    this.showPwdModal = true;
  }

  closePwd(): void {
    this.showPwdModal = false;
  }

  savePwd(): void {

    this.pwdError = '';

    if (!this.currentPwd) {
      this.pwdError = 'Enter current password';
      return;
    }

    if (this.newPwd.length < 6) {
      this.pwdError = 'New password must be at least 6 characters';
      return;
    }

    if (this.newPwd !== this.confirmPwd) {
      this.pwdError = 'Passwords do not match';
      return;
    }

    const request: ResetPasswordRequest = {
      oldPassword: this.currentPwd,
      newPassword: this.newPwd,
      confirmPassword: this.confirmPwd
    };

    this.userService.resetPassword(this.userId, request).subscribe({
      next: (res: string) => {
        if (res && res !== 'Password reset successfully') {
          this.pwdError = res;
          return;
        }

        this.showPwdModal = false;
        this.showToast('Password updated successfully');
      },
      error: (err) => {
        this.pwdError = err?.error?.message || err?.error || 'Password update failed';
      }
    });
  }

  // ==========================
  // PROFILE IMAGE
  // ==========================
  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || !input.files.length) {
      return;
    }

    const file = input.files[0];

    if (file.size > 5 * 1024 * 1024) {
      this.showToast('Please select an image smaller than 5 MB.');
      input.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = (e: any) => {
      const img = new Image();
      img.onload = () => {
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
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
        const base64String = compressedDataUrl.split(',')[1];

        this.profile.avatar = compressedDataUrl;

        const updateData: User = {
          userId: this.userId,
          name: this.profile.name,
          email: this.profile.email,
          phone: this.profile.phone,
          gender: 'Male',
          status: 'ACTIVE',
          profileImage: base64String
        };

        this.userService.updateUser(this.userId, updateData).subscribe({
          next: () => {
            this.showToast('Profile image updated');
          },
          error: (err) => {
            console.error('Failed to upload profile image:', err);
            this.showToast('Failed to update profile image');
          }
        });
      };
      img.src = e.target.result;
    };

    reader.readAsDataURL(file);
  }

  // ==========================
  // TOAST
  // ==========================
  private showToast(message: string): void {

    this.toastMsg = message;

    setTimeout(() => {
      this.toastMsg = '';
    }, 2500);
  }
}