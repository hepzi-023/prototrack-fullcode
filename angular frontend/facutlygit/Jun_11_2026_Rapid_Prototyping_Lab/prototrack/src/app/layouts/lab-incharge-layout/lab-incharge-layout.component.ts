import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { NotificationService } from '../../core/services/notification.service';
import { Notification as BackendNotification } from '../../core/models/notification';

interface NotificationItem {
  id: string;
  icon: string;
  iconClass: string;
  body: string;
  time: string;
  unread: boolean;
}

@Component({
  selector: 'app-lab-incharge-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule
  ],
  templateUrl: './lab-incharge-layout.component.html',
  styleUrl: './lab-incharge-layout.component.css'
})
export class LabInchargeLayoutComponent implements OnInit {

  isSidebarOpen = false;
  isNotificationOpen = false;

  pageTitle = 'Dashboard';

  userName = 'Lab Incharge';
  userRole = 'LAB IN-CHARGE';
  userInitials = 'LI';

  notifications: NotificationItem[] = [];

  constructor(
    private router: Router,
    private notificationService: NotificationService
  ) {
    this.loadLoggedInUserDetails();

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd)
      )
      .subscribe(() => {
        this.updatePageTitle();
      });

    this.updatePageTitle();
  }

  ngOnInit(): void {
    this.fetchBackendNotifications();
  }

  private loadLoggedInUserDetails(): void {
    const storedUserName =
      localStorage.getItem('userName') ||
      localStorage.getItem('name') ||
      localStorage.getItem('username');

    const storedRole =
      localStorage.getItem('role') ||
      localStorage.getItem('userRole');

    if (storedUserName) {
      this.userName = storedUserName;
    }

    if (storedRole) {
      this.userRole = storedRole;
    }

    this.userInitials = this.getInitials(this.userName);
  }

  private getInitials(name: string): string {
    if (!name) {
      return 'LI';
    }

    return name
      .trim()
      .split(' ')
      .filter(part => part.length > 0)
      .map(part => part.charAt(0))
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  private fetchBackendNotifications(): void {
    const rawUserId =
      localStorage.getItem('userId') ||
      localStorage.getItem('id') ||
      localStorage.getItem('loggedInUserId') || '2';

    const userId = Number(rawUserId) || 2;
    console.log('Fetching notifications from backend for userId:', userId);

    this.notificationService.getNotificationsByUserId(userId).subscribe({
      next: (res: any) => {
        console.log('Backend notification response:', res);
        const dataList: BackendNotification[] = Array.isArray(res)
          ? res
          : (res?.data || []);

        const liveList: NotificationItem[] = dataList.map((n: BackendNotification) => ({
          id: `NTF-${n.notificationId || n.id || 1}`,
          rawNotificationId: n.notificationId || n.id,
          icon: this.getNotificationIcon(n.notificationType),
          iconClass: this.getNotificationIconClass(n.notificationType),
          body: n.message || n.title || 'New Notification',
          time: n.createdAt ? this.formatNotificationTime(n.createdAt) : 'Just now',
          unread: !n.isRead
        }));

        this.notifications = liveList;
      },
      error: (err) => {
        console.error('Error loading backend notifications:', err);
      }
    });
  }

  private getNotificationIcon(type?: string): string {
    if (!type) {
      return '🔔';
    }

    if (type.includes('ALERT')) {
      return '⚠️';
    }

    if (type.includes('REQUEST')) {
      return '📦';
    }

    if (type.includes('RETURN')) {
      return '📋';
    }

    if (type.includes('TICKET')) {
      return '🎫';
    }

    if (type.includes('APPROVED')) {
      return '✅';
    }

    return '🔔';
  }

  private getNotificationIconClass(type?: string): string {
    if (!type) {
      return 'notif-icon-info';
    }

    if (type.includes('ALERT')) {
      return 'notif-icon-overdue';
    }

    if (type.includes('REQUEST')) {
      return 'notif-icon-request';
    }

    if (type.includes('RETURN')) {
      return 'notif-icon-request';
    }

    if (type.includes('TICKET')) {
      return 'notif-icon-ticket';
    }

    if (type.includes('APPROVED')) {
      return 'notif-icon-info';
    }

    return 'notif-icon-info';
  }

  private formatNotificationTime(createdAt: string): string {
    const date = new Date(createdAt);

    if (isNaN(date.getTime())) {
      return createdAt.split('T')[0];
    }

    return date.toLocaleString();
  }

  get unreadCount(): number {
    return this.notifications.filter(notification => notification.unread).length;
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  toggleNotifications(event: MouseEvent): void {
    event.stopPropagation();
    this.isNotificationOpen = !this.isNotificationOpen;
  }

  markAsRead(notification: NotificationItem & { rawNotificationId?: number }, event: MouseEvent): void {
    event.stopPropagation();

    if (!notification.unread) {
      return;
    }

    notification.unread = false;

    if (notification.rawNotificationId) {
      this.notificationService.markNotificationAsRead(notification.rawNotificationId).subscribe({
        next: () => console.log(`Notification ${notification.rawNotificationId} marked read on backend`),
        error: (err) => console.error('Failed to mark notification read on backend', err)
      });
    }
  }

  markAllRead(event: MouseEvent): void {
    event.stopPropagation();

    this.notifications.forEach(notification => {
      if (notification.unread) {
        notification.unread = false;
        const rawId = (notification as any).rawNotificationId;
        if (rawId) {
          this.notificationService.markNotificationAsRead(rawId).subscribe();
        }
      }
    });
  }

  private loadNotificationsFromStorage(): void {
    const userId =
      localStorage.getItem('userId') ||
      localStorage.getItem('id') ||
      localStorage.getItem('loggedInUserId');

    if (!userId) {
      return;
    }

    const storageKey = `rplms_notifications_${userId}`;
    const savedNotifications = localStorage.getItem(storageKey);

    if (savedNotifications) {
      try {
        this.notifications = JSON.parse(savedNotifications);
      } catch {
        this.notifications = [];
      }
    }
  }

  private saveNotificationsToStorage(): void {
    const userId =
      localStorage.getItem('userId') ||
      localStorage.getItem('id') ||
      localStorage.getItem('loggedInUserId');

    if (!userId) {
      return;
    }

    const storageKey = `rplms_notifications_${userId}`;
    localStorage.setItem(storageKey, JSON.stringify(this.notifications));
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

  @HostListener('document:click', ['$event'])
  closeNotificationOnOutsideClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.notif-wrapper')) {
      this.isNotificationOpen = false;
    }
  }

  private updatePageTitle(): void {
    const titles: { [key: string]: string } = {
      '/lab-incharge/dashboard': 'Dashboard',
      '/lab-incharge/inventory': 'Lab Asset Management',
      '/lab-incharge/team-workspace': 'Team Workspace',
      '/lab-incharge/tools': 'Tools Management',
      '/lab-incharge/components': 'Components Management',
      '/lab-incharge/requests-status': 'Tools Management',
      '/lab-incharge/material-returns': 'Components Management',
      '/lab-incharge/equipment-tracking': 'Equipment Tracking',
      '/lab-incharge/low-stock': 'Low Stock Alerts',
      '/lab-incharge/asset-exceptions': 'Asset Exceptions',
      '/lab-incharge/profile': 'Profile'
    };

    this.pageTitle = titles[this.router.url] || 'Dashboard';
  }
}