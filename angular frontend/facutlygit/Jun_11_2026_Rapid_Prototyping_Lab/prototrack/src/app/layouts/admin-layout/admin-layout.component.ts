import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { seedNotifications } from '../../core/data/notification';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.css'
})
export class AdminLayoutComponent implements OnInit {
  isSidebarCollapsed: boolean = false;
  isNotificationOpen: boolean = false;
  isProfileDropdownOpen: boolean = false;
  manageTeamOpen = false;
  manageLabOpen = false;
  componentRequestOpen = false;

  notifications = [...seedNotifications];
  unreadCount = 0;

  pageTitle: string = 'Admin Dashboard';
  pageSubtitle: string = 'Welcome back to your Admin Portal';

  constructor(private router: Router) {}

  ngOnInit() {
    this.updateUnreadCount();
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.updateTitles(event.urlAfterRedirects);
    });
    this.updateTitles(this.router.url);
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
    this.notifications.forEach(n => n.unread = false);
    this.updateUnreadCount();
  }

  toggleRead(notification: any, event?: Event) {
    if (event) event.stopPropagation();
    notification.unread = !notification.unread;
    this.updateUnreadCount();
  }

  deleteNotification(notification: any, event?: Event) {
    if (event) event.stopPropagation();
    this.notifications = this.notifications.filter(n => n.id !== notification.id);
    this.updateUnreadCount();
  }

  private updateTitles(url: string) {
    if (url.includes('/admin/add-profiles')) {
      this.pageTitle = 'Add Profiles';
      this.pageSubtitle = 'Create and register new student or faculty accounts';
    } else if (url.includes('/admin/create-team')) {
      this.pageTitle = 'Create Team';
      this.pageSubtitle = 'Assemble project teams and assign supervisors';
    } else if (url.includes('/admin/edit-team')) {
      this.pageTitle = 'Edit Team';
      this.pageSubtitle = 'Manage existing project team members and deadlines';
    } else if (url.includes('/admin/faculty-list')) {
      this.pageTitle = 'Faculty Directory';
      this.pageSubtitle = 'View and manage all registered faculty members';
    } else if (url.includes('/admin/trainee-list')) {
      this.pageTitle = 'Trainee Directory';
      this.pageSubtitle = 'View and manage all registered trainee students';
    } else if (url.includes('/admin/inventory')) {
      this.pageTitle = 'Inventory Management';
      this.pageSubtitle = 'Monitor lab components, stock, and tool inventory';
    } else if (url.includes('/admin/equipment-tracking')) {
      this.pageTitle = 'Equipment Tracking';
      this.pageSubtitle = 'Track machine status, bookings, and scheduled maintenance';
    } else if (url.includes('/admin/facrequests-status')) {
      this.pageTitle = 'Component Requests (Faculty)';
      this.pageSubtitle = 'Component inventory requests assigned to technical faculty';
    } else if (url.includes('/admin/labrequests-status')) {
      this.pageTitle = 'Component Requests (Lab Incharge)';
      this.pageSubtitle = 'Component and tool requests assigned to lab incharge';
    } else if (url.includes('/admin/project-details')) {
      this.pageTitle = 'Project Details';
      this.pageSubtitle = 'Track batch-wide project status and deliverables';
    } else {
      this.pageTitle = 'Admin Dashboard';
      this.pageSubtitle = 'Welcome back to your Admin Portal';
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
