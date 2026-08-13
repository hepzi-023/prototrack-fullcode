import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
  NavigationEnd
} from '@angular/router';
import { filter } from 'rxjs/operators';
import { forkJoin } from 'rxjs';

import { UserService } from '../../core/services/user.service';
import { NotificationService } from '../../core/services/notification.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-student-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet
  ],
  templateUrl: './student-layout.component.html',
  styleUrl: './student-layout.component.css'
})
export class StudentLayoutComponent implements OnInit {

  submenuOpen = false;
  isSidebarCollapsed = false;
  isNotificationOpen = false;
  isProfileDropdownOpen = false;

  notifications: any[] = [];
  unreadCount = 0;

  studentName = 'Trainee';
  avatarSrc = 'assets/images/OIP.webp';

  pageTitle = 'Dashboard';
  pageSubtitle = 'Welcome back to your Student Portal';

  constructor(
    private router: Router,
    private userService: UserService,
    private notificationService: NotificationService,
    private authService: AuthService
  ) {}

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  ngOnInit(): void {
    this.loadBackendData();

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd)
      )
      .subscribe((event: any) => {
        this.updateTitles(event.urlAfterRedirects);
      });

    this.updateTitles(this.router.url);
  }

  loadBackendData(): void {
    const userId = Number(
      localStorage.getItem('userId') || 3
    );

    forkJoin({
      profile: this.userService.getUserById(userId),
      notifs: this.notificationService.getNotificationsByUserId(userId)
    }).subscribe({
      next: ({ profile, notifs }: any) => {

        if (profile) {
          this.studentName =
            profile.name ||
            profile.userName ||
            profile.fullName ||
            'Trainee';

          const profileImage =
            profile.profileImage ||
            profile.image ||
            profile.photo ||
            profile.avatar;

          if (profileImage) {
            this.avatarSrc = profileImage.startsWith('data:')
              ? profileImage
              : `data:image/png;base64,${profileImage}`;
          }
        }

        const notifData =
          notifs?.data ||
          notifs ||
          [];

        const typeIcons: { [key: string]: string } = {
          APPROVAL: 'fa-circle-check',
          BOOKING: 'fa-calendar-check',
          ENQUIRY: 'fa-headset',
          SYSTEM: 'fa-circle-info'
        };

        const typeIconColors: { [key: string]: string } = {
          APPROVAL: '#10B981',
          BOOKING: '#3B82F6',
          ENQUIRY: '#F59E0B',
          SYSTEM: '#64748B'
        };

        const typeIconBgs: { [key: string]: string } = {
          APPROVAL: '#ECFDF5',
          BOOKING: '#EFF6FF',
          ENQUIRY: '#FFF7ED',
          SYSTEM: '#F1F5F9'
        };

        this.notifications = notifData.map((item: any) => {
          const type = item.notificationType || 'SYSTEM';

          return {
            id: item.notificationId || item.id,
            title: item.title || 'Notification',
            message: item.message || '',
            unread: !item.isRead,
            time: item.createdAt
              ? new Date(item.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : 'Just now',
            icon: typeIcons[type] || 'fa-bell',
            iconColor: typeIconColors[type] || '#4f46e5',
            iconBg: typeIconBgs[type] || '#e0e7ff'
          };
        });

        this.updateUnreadCount();
      },

      error: (err: any) => {
        console.error(
          'Failed to load layout backend data:',
          err
        );
      }
    });
  }

  toggleSubmenu(): void {
    this.submenuOpen = !this.submenuOpen;
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  toggleNotifications(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    this.isNotificationOpen = !this.isNotificationOpen;

    if (this.isNotificationOpen) {
      this.isProfileDropdownOpen = false;
    }
  }

  toggleProfileDropdown(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    this.isProfileDropdownOpen = !this.isProfileDropdownOpen;

    if (this.isProfileDropdownOpen) {
      this.isNotificationOpen = false;
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.isNotificationOpen = false;
    this.isProfileDropdownOpen = false;
  }

  updateUnreadCount(): void {
    this.unreadCount =
      this.notifications.filter(notification => notification.unread).length;
  }

  markAllAsRead(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    const unreadNotifications =
      this.notifications.filter(notification => notification.unread);

    unreadNotifications.forEach(notification => {
      this.notificationService
        .markNotificationAsRead(notification.id)
        .subscribe({
          next: () => {
            notification.unread = false;
            this.updateUnreadCount();
          },
          error: (err: any) => {
            console.error(
              'Failed to mark notification as read:',
              err
            );
          }
        });
    });
  }

  toggleRead(notification: any, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    this.notificationService
      .markNotificationAsRead(notification.id)
      .subscribe({
        next: () => {
          notification.unread = false;
          this.updateUnreadCount();
        },
        error: (err: any) => {
          console.error(
            'Failed to mark read:',
            err
          );
        }
      });
  }

  deleteNotification(notification: any, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    this.notifications =
      this.notifications.filter(item => item.id !== notification.id);

    this.updateUnreadCount();
  }

  private updateTitles(url: string): void {
    if (url.includes('/student/profile')) {
      this.pageTitle = 'My Profile';
      this.pageSubtitle = 'Manage your personal and academic information';
    } else if (url.includes('/student/projects/ongoing')) {
      this.pageTitle = 'Ongoing Projects';
      this.pageSubtitle = 'Manage and track your active projects';
      this.submenuOpen = true;
    } else if (url.includes('/student/projects/completed')) {
      this.pageTitle = 'Completed Projects';
      this.pageSubtitle = 'View all your completed projects';
      this.submenuOpen = true;
    } else if (url.includes('/student/support')) {
      this.pageTitle = 'Enquiry';
      this.pageSubtitle = 'Get help from your faculty';
    } else if (url.includes('/student/knowledge')) {
      this.pageTitle = 'Knowledge Base';
      this.pageSubtitle = 'Find resources, guides, and project templates';
    } else if (url.includes('/student/settings')) {
      this.pageTitle = 'Settings';
      this.pageSubtitle = 'Manage your account settings';
    } else {
      this.pageTitle = 'Dashboard';
      this.pageSubtitle = 'Welcome back to your Student Portal';
    }
  }
}