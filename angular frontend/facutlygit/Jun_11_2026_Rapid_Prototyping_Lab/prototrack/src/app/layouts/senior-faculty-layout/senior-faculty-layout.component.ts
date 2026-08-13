import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { forkJoin } from 'rxjs';
import { seedNotifications } from '../../core/data/notification';
import { NotificationService } from '../../core/services/notification.service';
import { UserService } from '../../core/services/user.service';

@Component({
  selector: 'app-senior-faculty-layout',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './senior-faculty-layout.component.html',
  styleUrl: './senior-faculty-layout.component.css'
})
export class SeniorFacultyLayoutComponent implements OnInit {
  isSidebarCollapsed: boolean = false;
  isNotificationOpen: boolean = false;
  isProfileDropdownOpen: boolean = false;
  manageTeamOpen = false;
  manageLabOpen = false;
  componentRequestOpen = false;

  notifications: any[] = [...seedNotifications];
  unreadCount = 0;
  facultyName = 'Senior Faculty';
  avatarSrc = '';

  pageTitle: string = 'Dashboard';
  pageSubtitle: string = 'Welcome back to your Senior Faculty Portal';

  constructor(
    private router: Router,
    private notificationService: NotificationService,
    private userService: UserService
  ) {}

  ngOnInit() {
    this.loadBackendData();
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.updateTitles(event.urlAfterRedirects);
    });
    this.updateTitles(this.router.url);
  }

  loadBackendData(): void {
    const userId = Number(
      localStorage.getItem('userId') || localStorage.getItem('id') || '1'
    );

    forkJoin({
      profile: this.userService.getUserById(userId),
      notifs: this.notificationService.getNotificationsByUserId(userId)
    }).subscribe({
      next: ({ profile, notifs }: any) => {
        if (profile) {
          this.facultyName = profile.name || 'Senior Faculty';
          const img = profile.profileImage;
          if (img) {
            this.avatarSrc = img.startsWith('data:') ? img : `data:image/png;base64,${img}`;
          }
        }

        const rawList = notifs?.data || notifs || [];
        if (Array.isArray(rawList) && rawList.length > 0) {
          const typeIcons: { [key: string]: string } = {
            APPROVAL: 'fa-circle-check',
            BOOKING: 'fa-calendar-check',
            ENQUIRY: 'fa-headset',
            SYSTEM: 'fa-circle-info'
          };
          const typeColors: { [key: string]: string } = {
            APPROVAL: '#10B981',
            BOOKING: '#3B82F6',
            ENQUIRY: '#F59E0B',
            SYSTEM: '#64748B'
          };
          const typeBgs: { [key: string]: string } = {
            APPROVAL: '#ECFDF5',
            BOOKING: '#EFF6FF',
            ENQUIRY: '#FFF7ED',
            SYSTEM: '#F1F5F9'
          };

          this.notifications = rawList.map((n: any) => {
            const type = n.notificationType || 'SYSTEM';
            return {
              id: n.notificationId || n.id,
              title: n.title || 'Notification',
              message: n.message || '',
              unread: !n.isRead,
              time: n.createdAt
                ? new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : 'Just now',
              icon: typeIcons[type] || 'fa-circle-info',
              iconBg: typeBgs[type] || '#EFF6FF',
              iconColor: typeColors[type] || '#2563EB'
            };
          });
        }

        this.updateUnreadCount();
      },
      error: (err) => {
        console.warn('Using initial notification seed data:', err);
        this.updateUnreadCount();
      }
    });
  }

  toggleManageTeam() {
    this.manageTeamOpen = !this.manageTeamOpen;
  }

  toggleManageLab() {
    this.manageLabOpen = !this.manageLabOpen;
  }

  toggleComponentRequest() {
    this.componentRequestOpen = !this.componentRequestOpen;
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  toggleNotifications(event?: Event) {
    if (event) event.stopPropagation();
    this.isNotificationOpen = !this.isNotificationOpen;
    if (this.isNotificationOpen) this.isProfileDropdownOpen = false;
  }

  toggleProfileDropdown(event?: Event) {
    if (event) event.stopPropagation();
    this.isProfileDropdownOpen = !this.isProfileDropdownOpen;
    if (this.isProfileDropdownOpen) this.isNotificationOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    this.isNotificationOpen = false;
    this.isProfileDropdownOpen = false;
  }

  updateUnreadCount() {
    this.unreadCount = this.notifications.filter(n => n.unread).length;
  }

  markAllAsRead(event?: Event) {
    if (event) event.stopPropagation();
    this.notifications.forEach(n => {
      n.unread = false;
      if (n.id) {
        this.notificationService.markNotificationAsRead(n.id).subscribe();
      }
    });
    this.updateUnreadCount();
  }

  toggleRead(notification: any, event?: Event) {
    if (event) event.stopPropagation();
    notification.unread = !notification.unread;
    if (!notification.unread && notification.id) {
      this.notificationService.markNotificationAsRead(notification.id).subscribe();
    }
    this.updateUnreadCount();
  }

  deleteNotification(notification: any, event?: Event) {
    if (event) event.stopPropagation();
    this.notifications = this.notifications.filter(n => n.id !== notification.id);
    this.updateUnreadCount();
  }

  private updateTitles(url: string) {
    if (url.includes('/senior-faculty/add-profiles')) {
      this.pageTitle = 'Add Profiles';
      this.pageSubtitle = 'Create and register new student or faculty accounts';
    } else if (url.includes('/senior-faculty/create-team')) {
      this.pageTitle = 'Create Team';
      this.pageSubtitle = 'Assemble project teams and assign supervisors';
      this.manageTeamOpen = true;
    } else if (url.includes('/senior-faculty/edit-team')) {
      this.pageTitle = 'Edit Team';
      this.pageSubtitle = 'Manage existing project team members and deadlines';
      this.manageTeamOpen = true;
    } else if (url.includes('/senior-faculty/faculty-list')) {
      this.pageTitle = 'Faculty Directory';
      this.pageSubtitle = 'View and manage all registered faculty members';
    } else if (url.includes('/senior-faculty/trainee-list')) {
      this.pageTitle = 'Trainee Directory';
      this.pageSubtitle = 'View and manage all registered trainee students';
    } else if (url.includes('/senior-faculty/inventory')) {
      this.pageTitle = 'Inventory Management';
      this.pageSubtitle = 'Monitor lab components, stock, and tool inventory';
      this.manageLabOpen = true;
    } else if (url.includes('/senior-faculty/equipment-tracking')) {
      this.pageTitle = 'Equipment Tracking';
      this.pageSubtitle = 'Track machine status, bookings, and scheduled maintenance';
      this.manageLabOpen = true;
    } else if (url.includes('/senior-faculty/facrequests-status')) {
      this.pageTitle = 'Component Requests (Faculty)';
      this.pageSubtitle = 'Component inventory requests assigned to technical faculty';
      this.manageLabOpen = true;
      this.componentRequestOpen = true;
    } else if (url.includes('/senior-faculty/labrequests-status')) {
      this.pageTitle = 'Component Requests (Lab Incharge)';
      this.pageSubtitle = 'Component and tool requests assigned to lab incharge';
      this.manageLabOpen = true;
      this.componentRequestOpen = true;
    } else if (url.includes('/senior-faculty/project-details')) {
      this.pageTitle = 'Project Details';
      this.pageSubtitle = 'Track batch-wide project status and deliverables';
    } else {
      this.pageTitle = 'Senior Faculty Dashboard';
      this.pageSubtitle = 'Welcome back to your Senior Faculty Portal';
    }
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
}
