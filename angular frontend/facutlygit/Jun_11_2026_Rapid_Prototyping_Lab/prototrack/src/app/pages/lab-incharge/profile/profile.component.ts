// import { CommonModule, Location } from '@angular/common';
// import { Component, OnInit } from '@angular/core';
// import { FormsModule, NgForm } from '@angular/forms';

// import { UserService } from '../../../core/services/user.service';
// import { NotificationService } from '../../../core/services/notification.service';
// import { UserResponse } from '../../../core/models/user';

// interface ProfileUser {
//   username: string;
//   name: string;
//   role: string;
//   avatar: string;
//   status: string;
//   location: string;
//   timezone: string;
//   email: string;
//   phone: string;
//   gender: string;
//   id: string;
//   password: string;
//   lastPasswordChange: string;
// }

// type ProfileDialog = 'edit' | 'password' | 'success' | null;

// @Component({
//   selector: 'app-profile',
//   standalone: true,
//   imports: [CommonModule, FormsModule],
//   templateUrl: './profile.component.html',
//   styleUrls: ['./profile.component.css']
// })
// export class ProfileComponent implements OnInit {
//   readonly databaseKey = 'rplms_db';

//   readonly fallbackAvatar =
//     'data:image/svg+xml;charset=UTF-8,' +
//     encodeURIComponent(`
//       <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
//         <rect width="240" height="240" fill="#ffffff"/>
//         <circle cx="120" cy="82" r="46" fill="#f2c48d"/>
//         <path d="M73 81c0-43 20-62 48-62 30 0 49 20 48 62-13 1-27-6-38-19-11 15-31 21-58 19z" fill="#24363b"/>
//         <path d="M52 226c4-54 31-86 68-86s64 32 68 86H52z" fill="#24363b"/>
//         <path d="M96 139l24 24 24-24-10 87h-28l-10-87z" fill="#ffffff"/>
//         <path d="M120 163l-9 15 9 16 9-16-9-15z" fill="#24363b"/>
//       </svg>
//     `);

//   user: ProfileUser = this.getDefaultUser();

//   editModel = {
//     name: '',
//     email: '',
//     phone: '',
//     role: ''
//   };

//   passwordModel = {
//     currentPassword: '',
//     newPassword: '',
//     confirmPassword: ''
//   };

//   activeDialog: ProfileDialog = null;
//   editError = '';
//   passwordError = '';
//   showCurrentPassword = false;
//   showNewPassword = false;
//   showConfirmPassword = false;
//   toastVisible = false;
//   toastMessage = '';
//   toastType: 'success' | 'error' = 'success';

//   private toastTimer?: ReturnType<typeof setTimeout>;

//   constructor(
//     private readonly location: Location,
//     private readonly userService: UserService,
//     private readonly notificationService: NotificationService
//   ) {}

//   get displayAvatar(): string {
//     const avatar = this.user.avatar?.trim();

//     if (
//       !avatar ||
//       avatar.includes('<a ') ||
//       avatar.includes('&lt;') ||
//       avatar.includes('target=')
//     ) {
//       return this.fallbackAvatar;
//     }

//     return avatar;
//   }

//   ngOnInit(): void {
//     this.loadUser();
//   }

//   goBack(): void {
//     this.location.back();
//   }

//   openEditProfile(): void {
//     this.editModel = {
//       name: this.user.name,
//       email: this.user.email,
//       phone: this.user.phone,
//       role: this.user.role
//     };

//     this.editError = '';
//     this.activeDialog = 'edit';
//   }

//   saveProfile(form: NgForm): void {
//     const name = this.editModel.name.trim();
//     const email = this.editModel.email.trim();
//     const phone = this.editModel.phone.trim();

//     if (form.invalid || !name || !email || !phone) {
//       this.editError = 'Please enter a valid name, email address, and phone number.';
//       return;
//     }

//     this.user = {
//       ...this.user,
//       name,
//       email,
//       phone
//     };

//     this.persistUser();
//     this.closeDialog();
//     this.showToast('Profile details updated successfully!');
//   }

//   openChangePassword(): void {
//     this.resetPasswordForm();
//     this.activeDialog = 'password';
//   }

//   updatePassword(form: NgForm): void {
//     this.passwordError = '';

//     const current = this.passwordModel.currentPassword.trim();
//     const next = this.passwordModel.newPassword.trim();
//     const confirm = this.passwordModel.confirmPassword.trim();

//     if (form.invalid || !current || !next || !confirm) {
//       this.passwordError = 'All password fields are required.';
//       return;
//     }

//     if (current !== this.user.password) {
//       this.passwordError = 'Incorrect current password.';
//       return;
//     }

//     if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(next)) {
//       this.passwordError =
//         'Password must contain at least 8 characters, one uppercase letter, one lowercase letter, and one number.';
//       return;
//     }

//     if (next !== confirm) {
//       this.passwordError = 'The new passwords do not match.';
//       return;
//     }

//     if (next === current) {
//       this.passwordError = 'The new password cannot be the same as the current password.';
//       return;
//     }

//     this.user = {
//       ...this.user,
//       password: next,
//       lastPasswordChange: this.formatToday()
//     };

//     this.persistUser();
//     this.resetPasswordForm();
//     this.activeDialog = 'success';
//   }

//   onPhotoSelected(event: Event): void {
//     const input = event.target as HTMLInputElement;
//     const file = input.files?.[0];

//     if (!file) {
//       return;
//     }

//     if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
//       this.showToast('Please select a PNG, JPG, or WebP image.', 'error');
//       input.value = '';
//       return;
//     }

//     if (file.size > 2 * 1024 * 1024) {
//       this.showToast('Please select an image smaller than 2 MB.', 'error');
//       input.value = '';
//       return;
//     }

//     const reader = new FileReader();

//     reader.onload = () => {
//       this.user = {
//         ...this.user,
//         avatar: String(reader.result || '')
//       };

//       this.persistUser();
//       this.showToast('Profile picture updated successfully!');
//     };

//     reader.readAsDataURL(file);
//     input.value = '';
//   }

//   useFallbackAvatar(event: Event): void {
//     const image = event.target as HTMLImageElement;
//     image.src = this.fallbackAvatar;
//   }

//   closeDialog(): void {
//     this.activeDialog = null;
//     this.editError = '';
//     this.passwordError = '';
//   }

//   private loadUser(): void {
//     const database = this.readDatabase();

//     this.user = {
//       ...this.getDefaultUser(),
//       ...(database['currentUser'] || {})
//     };

//     this.userService.getAllUsers().subscribe({
//       next: (users: UserResponse[]) => {
//         if (users && users.length > 0) {
//           const firstUser = users[0];
//           this.user = {
//             ...this.user,
//             username: firstUser.email || firstUser.name,
//             name: firstUser.name,
//             email: firstUser.email,
//             phone: firstUser.phone || this.user.phone,
//             role: firstUser.roleName || this.user.role,
//             id: `USR-${firstUser.userId}`
//           };
//           this.persistUser();
//         }
//       },
//       error: (err) => {
//         console.log('Using local user profile:', err);
//       }
//     });

//     if (
//       this.user.avatar?.includes('<a ') ||
//       this.user.avatar?.includes('&lt;') ||
//       this.user.avatar?.includes('target=')
//     ) {
//       this.user.avatar = '';
//     }

//     this.persistUser();
//   }

//   private readDatabase(): Record<string, any> {
//     try {
//       const stored = localStorage.getItem(this.databaseKey);
//       return stored ? JSON.parse(stored) : {};
//     } catch {
//       return {};
//     }
//   }

//   private persistUser(): void {
//     const database = this.readDatabase();
//     database['currentUser'] = this.user;

//     localStorage.setItem(this.databaseKey, JSON.stringify(database));

//     window.dispatchEvent(
//       new CustomEvent('rplms-user-updated', {
//         detail: this.user
//       })
//     );
//   }

//   private resetPasswordForm(): void {
//     this.passwordModel = {
//       currentPassword: '',
//       newPassword: '',
//       confirmPassword: ''
//     };

//     this.passwordError = '';
//     this.showCurrentPassword = false;
//     this.showNewPassword = false;
//     this.showConfirmPassword = false;
//   }

//   private formatToday(): string {
//     return new Intl.DateTimeFormat('en-GB', {
//       day: '2-digit',
//       month: 'long',
//       year: 'numeric'
//     }).format(new Date());
//   }

//   private showToast(
//     message: string,
//     type: 'success' | 'error' = 'success'
//   ): void {
//     if (this.toastTimer) {
//       clearTimeout(this.toastTimer);
//     }

//     this.toastMessage = message;
//     this.toastType = type;
//     this.toastVisible = true;

//     this.toastTimer = setTimeout(() => {
//       this.toastVisible = false;
//     }, 3500);
//   }

//   private getDefaultUser(): ProfileUser {
//     return {
//       username: 'priya.sharma@rplms.com',
//       name: 'Priya Sharma',
//       role: 'Lab Incharge',
//       avatar: '',
//       status: 'Active',
//       location: 'Main Lab Complex',
//       timezone: 'IST (UTC+5:30)',
//       email: 'priya.sharma@rplms.com',
//       phone: '+91 98765 43210',
//       gender: 'Female',
//       id: 'LIP-001',
//       password: 'password',
//       lastPasswordChange: '08 July 2026'
//     };
//   }
// }
import { CommonModule, Location } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

import { UserService } from '../../../core/services/user.service';
import { UserResponse, ResetPasswordRequest } from '../../../core/models/user';

interface ProfileUser {
  username: string;
  name: string;
  role: string;
  avatar: string;
  status: string;
  location: string;
  timezone: string;
  email: string;
  phone: string;
  gender: string;
  id: string;
  password: string;
  lastPasswordChange: string;
}

type ProfileDialog = 'edit' | 'password' | 'success' | null;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {

  readonly databaseKey = 'rplms_db';

  readonly fallbackAvatar =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect width="240" height="240" fill="#ffffff"/>
        <circle cx="120" cy="82" r="46" fill="#f2c48d"/>
        <path d="M73 81c0-43 20-62 48-62 30 0 49 20 48 62-13 1-27-6-38-19-11 15-31 21-58 19z" fill="#24363b"/>
        <path d="M52 226c4-54 31-86 68-86s64 32 68 86H52z" fill="#24363b"/>
        <path d="M96 139l24 24 24-24-10 87h-28l-10-87z" fill="#ffffff"/>
        <path d="M120 163l-9 15 9 16 9-16-9-15z" fill="#24363b"/>
      </svg>
    `);

  user: ProfileUser = this.getDefaultUser();

  editModel = {
    name: '',
    email: '',
    phone: '',
    role: ''
  };

  passwordModel = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  };

  activeDialog: ProfileDialog = null;

  editError = '';
  passwordError = '';

  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  toastVisible = false;
  toastMessage = '';
  toastType: 'success' | 'error' = 'success';

  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly location: Location,
    private readonly userService: UserService
  ) {}

  get displayAvatar(): string {
    const avatar = this.user.avatar?.trim();

    if (
      !avatar ||
      avatar.includes('<a ') ||
      avatar.includes('&lt;') ||
      avatar.includes('target=')
    ) {
      return this.fallbackAvatar;
    }

    return avatar;
  }

  ngOnInit(): void {
    this.loadUser();
  }

  goBack(): void {
    this.location.back();
  }

  openEditProfile(): void {
    this.editModel = {
      name: this.user.name,
      email: this.user.email,
      phone: this.user.phone,
      role: this.user.role
    };

    this.editError = '';
    this.activeDialog = 'edit';
  }

  saveProfile(form: NgForm): void {
    const name = this.editModel.name.trim();
    const email = this.editModel.email.trim();
    const phone = this.editModel.phone.trim();

    if (form.invalid || !name || !email || !phone) {
      this.editError = 'Please enter a valid name, email address, and phone number.';
      return;
    }

    this.user = {
      ...this.user,
      name,
      email,
      phone
    };

    localStorage.setItem('userName', name);
    localStorage.setItem('email', email);
    localStorage.setItem('phone', phone);

    this.persistUser();
    this.closeDialog();
    this.showToast('Profile details updated successfully!');
  }

  openChangePassword(): void {
    this.resetPasswordForm();
    this.activeDialog = 'password';
  }

  updatePassword(form: NgForm): void {
    this.passwordError = '';

    const current = this.passwordModel.currentPassword.trim();
    const next = this.passwordModel.newPassword.trim();
    const confirm = this.passwordModel.confirmPassword.trim();

    if (form.invalid || !current || !next || !confirm) {
      this.passwordError = 'All password fields are required.';
      return;
    }

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(next)) {
      this.passwordError =
        'Password must contain at least 8 characters, one uppercase letter, one lowercase letter, and one number.';
      return;
    }

    if (next !== confirm) {
      this.passwordError = 'The new passwords do not match.';
      return;
    }

    if (next === current) {
      this.passwordError = 'The new password cannot be the same as the current password.';
      return;
    }

    const userId = Number(
      localStorage.getItem('userId') ||
      localStorage.getItem('id') ||
      '1'
    );

    const payload: ResetPasswordRequest = {
      oldPassword: current,
      newPassword: next,
      confirmPassword: confirm
    };

    this.userService.changePassword(userId, payload).subscribe({
      next: (res: string) => {
        if (res && res !== 'Password reset successfully') {
          this.passwordError = res;
          return;
        }

        this.user = {
          ...this.user,
          password: next,
          lastPasswordChange: this.formatToday()
        };

        this.persistUser();
        this.resetPasswordForm();
        this.activeDialog = 'success';
      },
      error: (err) => {
        console.error('Password change error:', err);
        this.passwordError = err?.error?.message || err?.error || 'Unable to update password. Please check current password.';
      }
    });
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.showToast('Please select a PNG, JPG, or WebP image.', 'error');
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.showToast('Please select an image smaller than 5 MB.', 'error');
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

        this.user = {
          ...this.user,
          avatar: compressedDataUrl
        };

        this.persistUser();

        const userId = Number(
          localStorage.getItem('userId') ||
          localStorage.getItem('id') ||
          '1'
        );

        const updateData = {
          userId: userId,
          name: this.user.name,
          email: this.user.email,
          phone: this.user.phone,
          gender: 'Female',
          status: 'ACTIVE',
          profileImage: base64String
        };

        this.userService.updateUser(userId, updateData).subscribe({
          next: () => {
            this.showToast('Profile picture updated successfully!');
          },
          error: (err) => {
            console.error('Failed to sync profile image to backend:', err);
            this.showToast('Profile picture updated locally.');
          }
        });
      };
      img.src = e.target.result;
    };

    reader.readAsDataURL(file);
    input.value = '';
  }

  useFallbackAvatar(event: Event): void {
    const image = event.target as HTMLImageElement;
    image.src = this.fallbackAvatar;
  }

  closeDialog(): void {
    this.activeDialog = null;
    this.editError = '';
    this.passwordError = '';
  }

  private loadUser(): void {
    const database = this.readDatabase();

    this.user = {
      ...this.getDefaultUser(),
      ...(database['currentUser'] || {})
    };

    const loggedInUserId =
      localStorage.getItem('userId') ||
      localStorage.getItem('id') ||
      localStorage.getItem('loggedInUserId');

    if (!loggedInUserId) {
      console.error('Logged-in user ID not found in localStorage');
      return;
    }

    console.log('Loading profile for userId:', loggedInUserId);

    this.userService.getAllUsers().subscribe({
      next: (users: UserResponse[]) => {
        if (!users || users.length === 0) {
          console.error('No users found from backend');
          return;
        }

        const loggedInUser = users.find(
          user => Number(user.userId) === Number(loggedInUserId)
        );

        if (!loggedInUser) {
          console.error('Logged-in user not found in users list');
          return;
        }

        this.user = {
          ...this.user,
          username: loggedInUser.email || loggedInUser.name,
          name: loggedInUser.name,
          email: loggedInUser.email,
          phone: loggedInUser.phone || '',
          role: loggedInUser.roleName || this.user.role,
          id: `USR-${loggedInUser.userId}`
        };

        localStorage.setItem('userId', String(loggedInUser.userId));
        localStorage.setItem('userName', loggedInUser.name);
        localStorage.setItem('email', loggedInUser.email);
        localStorage.setItem('phone', loggedInUser.phone || '');
        localStorage.setItem('role', loggedInUser.roleName || this.user.role);

        if (
          this.user.avatar?.includes('<a ') ||
          this.user.avatar?.includes('&lt;') ||
          this.user.avatar?.includes('target=')
        ) {
          this.user.avatar = '';
        }

        this.persistUser();
      },
      error: (err) => {
        console.log('Using local user profile:', err);
      }
    });
  }

  private readDatabase(): Record<string, any> {
    try {
      const stored = localStorage.getItem(this.databaseKey);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  private persistUser(): void {
    const database = this.readDatabase();

    database['currentUser'] = this.user;

    localStorage.setItem(this.databaseKey, JSON.stringify(database));

    window.dispatchEvent(
      new CustomEvent('rplms-user-updated', {
        detail: this.user
      })
    );
  }

  private resetPasswordForm(): void {
    this.passwordModel = {
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    };

    this.passwordError = '';
    this.showCurrentPassword = false;
    this.showNewPassword = false;
    this.showConfirmPassword = false;
  }

  private formatToday(): string {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(new Date());
  }

  private showToast(
    message: string,
    type: 'success' | 'error' = 'success'
  ): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }

    this.toastMessage = message;
    this.toastType = type;
    this.toastVisible = true;

    this.toastTimer = setTimeout(() => {
      this.toastVisible = false;
    }, 3500);
  }

  private getDefaultUser(): ProfileUser {
    return {
      username: '',
      name: 'User',
      role: 'User',
      avatar: '',
      status: 'Active',
      location: 'Main Lab Complex',
      timezone: 'IST (UTC+5:30)',
      email: '',
      phone: '',
      gender: '',
      id: '',
      password: 'password',
      lastPasswordChange: '08 July 2026'
    };
  }
}