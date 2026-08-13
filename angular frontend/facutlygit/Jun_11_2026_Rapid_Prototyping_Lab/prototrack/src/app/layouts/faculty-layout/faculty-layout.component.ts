// import { Component } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { Router, RouterModule } from '@angular/router';

// @Component({
//   selector: 'app-faculty-layout',
//   standalone: true,
//   imports: [
//     CommonModule,
//     RouterModule
//   ],
//   templateUrl: './faculty-layout.component.html',
//   styleUrl: './faculty-layout.component.css'
// })
// export class FacultyLayoutComponent {

//   userName = localStorage.getItem('name') || 'Faculty';
//   role = localStorage.getItem('role') || 'Technical Faculty';

//   constructor(private router: Router) {}

//   logout(): void {
//     localStorage.clear();
//     this.router.navigate(['/login']);
//   }
// }
import { Component, HostListener, OnInit, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd, Event as RouterEvent } from '@angular/router';
import { filter } from 'rxjs/operators';

import { NotificationService } from '../../core/services/notification.service';
import { Notification } from '../../core/models/notification';

@Component({
  selector: 'app-faculty-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule
  ],
  templateUrl: './faculty-layout.component.html',
  styleUrl: './faculty-layout.component.css'
})
export class FacultyLayoutComponent implements OnInit {

  userName: string = localStorage.getItem('name') || 'Dr. Faculty Name';
  role: string = localStorage.getItem('role') || 'Technical Faculty';
  userEmail: string = localStorage.getItem('email') || 'faculty@ilp.edu';
  userPhone: string = localStorage.getItem('phone') || '+91 98765 43210';

  notifications: Notification[] = [];
  unreadCount: number = 0;
  dropdownOpen: boolean = false;
  notificationLoading: boolean = false;
  showProfilePopup: boolean = false;
  currentTitle: string = 'Dashboard';

  userId: number = Number(localStorage.getItem('userId')) || 1;

  constructor(
    private router: Router,
    @Optional() private notificationService?: NotificationService
  ) {}

  ngOnInit(): void {
    this.updateTitleFromUrl(this.router.url);
    this.router.events.pipe(
      filter((event: RouterEvent): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      this.updateTitleFromUrl(event.urlAfterRedirects || event.url);
    });

    this.loadNotifications();
    this.loadUnreadCount();
  }

  updateTitleFromUrl(url: string): void {
    if (url.includes('/dashboard')) this.currentTitle = 'Dashboard';
    else if (url.includes('/teams')) this.currentTitle = 'My Teams';
    else if (url.includes('/component-requests')) this.currentTitle = 'Component Request';
    else if (url.includes('/enquiries')) this.currentTitle = 'Enquiry';
    else if (url.includes('/knowledge-base')) this.currentTitle = 'Knowledge Base';
    else if (url.includes('/profile')) this.currentTitle = 'Profile';
    else this.currentTitle = 'Dashboard';
  }

  openProfilePopup(): void {
    this.showProfilePopup = true;
  }

  closeProfilePopup(): void {
    this.showProfilePopup = false;
  }

  goToFullProfile(): void {
    this.closeProfilePopup();
    this.router.navigate(['/faculty/profile']);
  }

  logout(): void {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {
      console.warn('Error clearing storage on logout:', e);
    }
    this.router.navigate(['/login']);
  }

  toggleNotificationDropdown(event: MouseEvent): void {
    event.stopPropagation();

    this.dropdownOpen = !this.dropdownOpen;

    if (this.dropdownOpen) {
      this.loadNotifications();
      this.loadUnreadCount();
    }
  }

  loadNotifications(): void {
    if (!this.notificationService) return;
    this.notificationLoading = true;

    this.notificationService
      .getNotificationsByUserId(this.userId)
      .subscribe({
        next: (response) => {
          this.notifications = response.data || [];
          this.notificationLoading = false;
        },
        error: (error) => {
          console.error('Failed to fetch notifications:', error);
          this.notificationLoading = false;
        }
      });
  }

  loadUnreadCount(): void {
    if (!this.notificationService) return;

    this.notificationService
      .getUnreadCount(this.userId)
      .subscribe({
        next: (response) => {
          this.unreadCount = response.data || 0;
        },
        error: (error) => {
          console.error('Failed to fetch unread count:', error);
        }
      });
  }

  onNotificationClick(notification: Notification): void {
    const notificationId = notification.notificationId || notification.id;

    if (!notification.isRead && notificationId && this.notificationService) {
      this.notificationService
        .markNotificationAsRead(notificationId)
        .subscribe({
          next: () => {
            notification.isRead = true;

            if (this.unreadCount > 0) {
              this.unreadCount--;
            }

            this.navigateByNotification(notification);
          },
          error: (error) => {
            console.error('Failed to mark notification as read:', error);
            this.navigateByNotification(notification);
          }
        });
    } else {
      this.navigateByNotification(notification);
    }

    this.dropdownOpen = false;
  }

  markAllNotificationsRead(event: MouseEvent): void {

    event.stopPropagation();

    const unreadNotifications = this.notifications.filter(
      notification => !notification.isRead
    );

    unreadNotifications.forEach(notification => {
      const notificationId = notification.notificationId || notification.id;

      if (notificationId && this.notificationService) {
        this.notificationService
          .markNotificationAsRead(notificationId)
          .subscribe();
      }


      notification.isRead = true;
    });

    this.unreadCount = 0;
  }

  getNotificationIcon(notificationType: string): string {
    switch (notificationType) {
      case 'APPROVAL':
        return 'fa-clipboard-list';

      case 'SUBMISSION':
        return 'fa-file-lines';

      case 'APPROVED':
        return 'fa-circle-check';

      case 'REJECTED':
        return 'fa-circle-xmark';

      case 'ENQUIRY':
      case 'TICKET':
        return 'fa-ticket';

      case 'COMPONENT':
        return 'fa-box-open';

      default:
        return 'fa-bell';
    }
  }

  getNotificationIconClass(notificationType: string): string {
    switch (notificationType) {
      case 'APPROVAL':
        return 'type-approval';

      case 'SUBMISSION':
        return 'type-submit';

      case 'APPROVED':
        return 'type-approved';

      case 'REJECTED':
        return 'type-rejected';

      case 'ENQUIRY':
      case 'TICKET':
        return 'type-ticket';

      case 'COMPONENT':
        return 'type-component';

      default:
        return 'type-default';
    }
  }

  getNotificationTimeAgo(createdAt: string): string {
    if (!createdAt) {
      return '';
    }

    const createdTime = new Date(createdAt).getTime();
    const currentTime = new Date().getTime();

    const difference = currentTime - createdTime;
    const minutes = Math.floor(difference / 60000);

    if (minutes < 1) {
      return 'Just now';
    }

    if (minutes < 60) {
      return `${minutes}m ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `${hours}h ago`;
    }

    const days = Math.floor(hours / 24);

    return `${days}d ago`;
  }

  navigateByNotification(notification: Notification): void {
    switch (notification.moduleName) {
      case 'ENQUIRY_MANAGEMENT':
      case 'TICKET_MANAGEMENT':
        this.router.navigate(['/faculty/enquiries']);
        break;

      case 'COMPONENT_REQUEST':
        this.router.navigate(['/faculty/component-request']);
        break;

      case 'DOCUMENT_REVIEW':
      case 'DOCUMENTS':
        this.router.navigate(['/faculty/documents']);
        break;

      case 'TEAM_APPROVAL':
        this.router.navigate(['/faculty/team-approval']);
        break;

      case 'KNOWLEDGE_BASE':
        this.router.navigate(['/faculty/knowledge-base']);
        break;

      case 'TEAMS':
        this.router.navigate(['/faculty/teams']);
        break;

      default:
        this.router.navigate(['/faculty/enquiries']);
        break;
    }
  }

  @HostListener('document:click')
  closeNotificationDropdown(): void {
    this.dropdownOpen = false;
  }
}