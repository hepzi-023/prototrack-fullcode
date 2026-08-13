// import { Component } from '@angular/core';
// import { CommonModule } from '@angular/common';

// @Component({
//   selector: 'app-sfdashboard',
//   standalone: true,
//   imports: [CommonModule],
//   templateUrl: './sfdashboard.component.html',
//   styleUrls: ['./sfdashboard.component.css']
// })
// export class SfdashboardComponent {

//   selectedYear = '2026';
//   selectedBatch = 'all';

//   totalTrainees = 540;
//   technicalFaculty = 32;
//   activeProjects = 118;

//   nearDeadline = 5;
//   waitingResources = 3;
//   overdueProjects = 1;
//   developmentProjects = 18;
//   testingProjects = 16;
//   documentationPending = 11;

//   batches = [
//     {
//       name: 'Batch-01',
//       status: 'Completed',
//       teams: 28,
//       progress: 100,
//       color: 'green-fill'
//     },
//     {
//       name: 'Batch-02',
//       status: 'In Progress',
//       teams: 36,
//       progress: 75,
//       color: 'blue-fill'
//     },
//     {
//       name: 'Batch-03',
//       status: 'In Progress',
//       teams: 32,
//       progress: 60,
//       color: 'orange-fill'
//     },
//     {
//       name: 'Batch-04',
//       status: 'Planned',
//       teams: 22,
//       progress: 0,
//       color: 'purple-fill'
//     }
//   ];
// }

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { UserService } from '../../../core/services/user.service';
import { ProjectService } from '../../../core/services/project.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ComponentInventoryService } from '../../../core/services/component-inventory.service';
import { ToolInventoryService } from '../../../core/services/tool-inventory.service';
import { User, Batch } from '../../../core/models/user';
import { ProjectTeamDto, ProjectStageDto } from '../../../core/models/project';

@Component({
  selector: 'app-sfdashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './sfdashboard.component.html',
  styleUrls: ['./sfdashboard.component.css']
})
export class SfdashboardComponent implements OnInit {

  // Current year default filter
  selectedYear: string = new Date().getFullYear().toString();
  selectedBatch: string = 'all';

  years: number[] = [];
  allBatchesList: Batch[] = [];
  availableBatchesForYear: any[] = [];

  loggedInUserId = 0;
  loggedInUserName = 'User';

  totalTrainees = 0;
  technicalFaculty = 0;
  activeProjects = 0;

  nearDeadline = 0;
  waitingResources = 0;
  overdueProjects = 0;
  developmentProjects = 0;
  testingProjects = 0;
  documentationPending = 0;
  unreadCount = 0;
  completedPercentage = 0;
  inProgressPercentage = 0;
  plannedPercentage = 0;

  completedStroke = 0;
  inProgressStroke = 0;
  plannedStroke = 0;

  batches: any[] = [];

  constructor(
    private userService: UserService,
    private projectService: ProjectService,
    private notificationService: NotificationService,
    private componentInventoryService: ComponentInventoryService,
    private toolInventoryService: ToolInventoryService
  ) {}

  ngOnInit(): void {
    this.loggedInUserId = Number(localStorage.getItem('userId')) || 0;
    this.loggedInUserName = localStorage.getItem('name') || 'Senior Faculty';

    if (this.loggedInUserId > 0) {
      this.loadNotifications(this.loggedInUserId);
    }

    this.loadYearsAndInit();
  }

  private loadYearsAndInit(): void {
    const currentYear = new Date().getFullYear();

    this.projectService.getAllProjects().subscribe({
      next: (projects: ProjectTeamDto[]) => {
        const projectYears = projects.map(p => p.year).filter(y => !!y && !isNaN(y));
        const allYearsSet = new Set([currentYear, currentYear - 1, currentYear - 2, ...projectYears]);

        this.years = Array.from(allYearsSet).sort((a, b) => b - a);

        // Ensure current year is selected by default
        if (!this.selectedYear || !this.years.includes(Number(this.selectedYear))) {
          this.selectedYear = String(currentYear);
        }

        this.loadBatchesList();
      },
      error: (err) => {
        console.error('Error loading project years:', err);
        this.years = [currentYear, currentYear - 1, currentYear - 2];
        this.selectedYear = String(currentYear);
        this.loadBatchesList();
      }
    });
  }

  private loadBatchesList(): void {
    this.userService.getAllBatches().subscribe({
      next: (batches: Batch[]) => {
        this.allBatchesList = batches;
        this.filterBatchesForSelectedYear();
        this.refreshDashboardData();
      },
      error: (err) => {
        console.error('Error loading batches list:', err);
        this.allBatchesList = [];
        this.availableBatchesForYear = [];
        this.refreshDashboardData();
      }
    });
  }

  onYearChange(): void {
    console.log('Senior Faculty selected year:', this.selectedYear);
    this.selectedBatch = 'all'; // Reset batch selection when year changes
    this.filterBatchesForSelectedYear();
    this.refreshDashboardData();
  }

  onBatchChange(): void {
    console.log('Senior Faculty selected batch:', this.selectedBatch);
    this.refreshDashboardData();
  }

  private filterBatchesForSelectedYear(): void {
    if (!this.selectedYear) {
      this.availableBatchesForYear = [];
      return;
    }

    const yearNum = Number(this.selectedYear);

    this.projectService.getAllProjects().subscribe({
      next: (projects: ProjectTeamDto[]) => {
        const yearProjects = projects.filter(p => p.year === yearNum);
        const yearBatchIds = new Set(yearProjects.map(p => p.batchId).filter(bId => !!bId));

        if (yearBatchIds.size > 0) {
          this.availableBatchesForYear = this.allBatchesList.filter(b => yearBatchIds.has(b.batchId));
        } else {
          this.availableBatchesForYear = [...this.allBatchesList];
        }
      },
      error: () => {
        this.availableBatchesForYear = [...this.allBatchesList];
      }
    });
  }

  refreshDashboardData(): void {
    this.loadUsers();
    this.loadProjects();
    this.loadBatchesOverview();
    this.loadProjectStages();
  }

  private loadUsers(): void {
    this.userService.getAllUsers().subscribe({
      next: (users: any[]) => {
        let filteredUsers = users;

        // Filter users by selected year
        if (this.selectedYear) {
          const yearNum = Number(this.selectedYear);
          filteredUsers = filteredUsers.filter(u => !u.year || u.year === yearNum);
        }

        // Filter users by selected batch
        if (this.selectedBatch !== 'all') {
          const batchIdNum = Number(this.selectedBatch);
          filteredUsers = filteredUsers.filter(u => u.batch?.batchId === batchIdNum);
        }

        // Trainees (Role ID 3: Scrum, Role ID 6: Member, or roleName Student/Trainee)
        this.totalTrainees = filteredUsers.filter(u =>
          u.role?.roleId === 3 ||
          u.role?.roleId === 6 ||
          u.role?.roleName?.toUpperCase() === 'STUDENT' ||
          u.role?.roleName?.toUpperCase() === 'MEMBER'
        ).length;

        // Technical Faculty (Role ID 2 or roleName Technical Faculty)
        this.technicalFaculty = filteredUsers.filter(u =>
          u.role?.roleId === 2 ||
          u.role?.roleName?.toUpperCase() === 'FACULTY' ||
          u.role?.roleName?.toUpperCase() === 'TECHNICAL FACULTY'
        ).length;
      },
      error: err => console.error('Error loading users:', err)
    });
  }

  private loadProjects(): void {
    this.projectService.getAllProjects().subscribe({
      next: (projects: ProjectTeamDto[]) => {
        let filteredProjects = projects;

        // Filter projects by selected year
        if (this.selectedYear) {
          const yearNum = Number(this.selectedYear);
          filteredProjects = filteredProjects.filter(p => p.year === yearNum);
        }

        // Filter projects by selected batch
        if (this.selectedBatch !== 'all') {
          const batchIdNum = Number(this.selectedBatch);
          filteredProjects = filteredProjects.filter(p => p.batchId === batchIdNum);
        }

        this.activeProjects = filteredProjects.filter(
          p => p.projectStatus?.toUpperCase() !== 'COMPLETED'
        ).length;

        const totalProjects = filteredProjects.length;

        const completedProjects = filteredProjects.filter(
          p => p.projectStatus?.toUpperCase() === 'COMPLETED'
        ).length;

        const inProgressProjects = filteredProjects.filter(
          p => p.projectStatus?.toUpperCase() === 'ONGOING' || p.projectStatus?.toUpperCase() === 'IN PROGRESS'
        ).length;

        const plannedProjects = filteredProjects.filter(
          p => p.projectStatus?.toUpperCase() === 'PENDING' || p.projectStatus?.toUpperCase() === 'PLANNED'
        ).length;

        this.completedPercentage = totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;
        this.inProgressPercentage = totalProjects > 0 ? Math.round((inProgressProjects / totalProjects) * 100) : 0;
        this.plannedPercentage = totalProjects > 0 ? Math.round((plannedProjects / totalProjects) * 100) : 0;

        const circumference = 565.48;
        this.completedStroke = (this.completedPercentage / 100) * circumference;
        this.inProgressStroke = (this.inProgressPercentage / 100) * circumference;
        this.plannedStroke = (this.plannedPercentage / 100) * circumference;

        const today = new Date();

        this.nearDeadline = filteredProjects.filter(p => {
          if (!p.deadline) return false;
          const deadline = new Date(p.deadline);
          const diffDays = (deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
          return diffDays >= 0 && diffDays <= 7;
        }).length;

        this.overdueProjects = filteredProjects.filter(p => {
          if (!p.deadline) return false;
          return new Date(p.deadline) < today && p.projectStatus?.toUpperCase() !== 'COMPLETED';
        }).length;
      },
      error: err => console.error('Error loading projects:', err)
    });
  }

  private loadBatchesOverview(): void {
    forkJoin({
      batches: this.userService.getAllBatches(),
      projects: this.projectService.getAllProjects()
    }).subscribe({
      next: ({ batches, projects }: { batches: Batch[], projects: ProjectTeamDto[] }) => {
        let yearProjects = projects;
        if (this.selectedYear) {
          const yearNum = Number(this.selectedYear);
          yearProjects = projects.filter(p => p.year === yearNum);
        }

        let displayBatches = batches;

        if (this.selectedBatch !== 'all') {
          const batchIdNum = Number(this.selectedBatch);
          displayBatches = batches.filter(b => b.batchId === batchIdNum);
        } else if (this.availableBatchesForYear.length > 0) {
          const yearBatchIds = new Set(this.availableBatchesForYear.map(b => b.batchId));
          displayBatches = batches.filter(b => yearBatchIds.has(b.batchId));
        }

        this.batches = displayBatches.map(b => {
          const batchProjects = yearProjects.filter(p => p.batchId === b.batchId);
          const teamCount = batchProjects.length;
          const completedCount = batchProjects.filter(p => p.projectStatus?.toUpperCase() === 'COMPLETED').length;
          const progress = teamCount > 0 ? Math.round((completedCount / teamCount) * 100) : 0;

          let status = 'In Progress';
          let color = 'blue-fill';

          if (progress === 100 && teamCount > 0) {
            status = 'Completed';
            color = 'green-fill';
          } else if (progress === 0 && teamCount === 0) {
            status = 'Planned';
            color = 'purple-fill';
          } else if (progress > 50) {
            color = 'blue-fill';
          } else {
            color = 'orange-fill';
          }

          return {
            batchId: b.batchId,
            name: b.batchName,
            status,
            teams: teamCount,
            progress,
            color
          };
        });
      },
      error: err => console.error('Error loading batches overview:', err)
    });
  }

  private loadProjectStages(): void {
    this.projectService.getAllProjects().subscribe({
      next: (projects: ProjectTeamDto[]) => {
        let filteredProjects = projects;

        if (this.selectedYear) {
          const yearNum = Number(this.selectedYear);
          filteredProjects = filteredProjects.filter(p => p.year === yearNum);
        }

        if (this.selectedBatch !== 'all') {
          const batchIdNum = Number(this.selectedBatch);
          filteredProjects = filteredProjects.filter(p => p.batchId === batchIdNum);
        }

        const projectIds = filteredProjects.map(p => p.projectId);

        // 1. Compute Project Stage Based Details (Development, Testing, Documentation)
        this.projectService.getAllProjectStages().subscribe({
          next: (stages: ProjectStageDto[]) => {
            const filteredStages = stages.filter(s => projectIds.includes(s.projectId));

            this.documentationPending = filteredStages.filter(
              s => !s.submissionStatus || s.submissionStatus?.toUpperCase() !== 'APPROVED'
            ).length;

            this.developmentProjects = filteredStages.filter(
              s => s.currentStage && s.submissionStatus?.toUpperCase() !== 'APPROVED'
            ).length;

            this.testingProjects = filteredStages.filter(
              s => s.submissionStatus?.toUpperCase() === 'UNDER_REVIEW' || s.submissionStatus?.toUpperCase() === 'SUBMITTED'
            ).length;
          },
          error: err => console.error('Error loading project stages:', err)
        });

        // 2. Compute Waiting Resources (Pending Component & Tool Requests for selected projects)
        if (projectIds.length > 0) {
          forkJoin({
            compReqs: this.componentInventoryService.getComponentRequests().pipe(catchError(() => of([]))),
            toolReqs: this.toolInventoryService.getToolRequests().pipe(catchError(() => of([])))
          }).subscribe({
            next: ({ compReqs, toolReqs }: any) => {
              const isPending = (r: any) => {
                const st = (r.approvalStatus || r.status || '').toUpperCase();
                return st === 'PENDING' || st === 'SUBMITTED' || st === 'WAITING';
              };

              const pendingComp = (compReqs || []).filter(
                (r: any) => projectIds.includes(r.projectId) && isPending(r)
              ).length;

              const pendingTool = (toolReqs || []).filter(
                (r: any) => projectIds.includes(r.projectId) && isPending(r)
              ).length;

              this.waitingResources = pendingComp + pendingTool;
            },
            error: () => {
              this.waitingResources = 0;
            }
          });
        } else {
          this.waitingResources = 0;
        }
      },
      error: err => console.error('Error loading projects for stages:', err)
    });
  }

  private loadNotifications(userId: number): void {
    this.notificationService.getUnreadCount(userId).subscribe({
      next: response => {
        this.unreadCount = response.data;
      },
      error: error => console.error('Error loading notifications:', error)
    });
  }
}
