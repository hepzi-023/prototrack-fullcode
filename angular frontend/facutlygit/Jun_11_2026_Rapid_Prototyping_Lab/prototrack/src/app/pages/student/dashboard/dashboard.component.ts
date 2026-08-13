import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { ProjectService } from '../../../core/services/project.service';
import { NotificationService } from '../../../core/services/notification.service';
import { EnquiryManagementService } from '../../../core/services/enquiry.service';
import { EquipmentService } from '../../../core/services/equipment.service';

import {
  ProjectStageDto,
  ProjectTeamDto,
  StageMasterDto,
  TeamMemberDto
} from '../../../core/models/project';

import { EnquiryResponse } from '../../../core/models/enquiry';

interface ProjectStageResponse extends Partial<ProjectStageDto> {
  project?: {
    projectId?: number;
    id?: number;
  };

  stage?: {
    stageId?: number;
    id?: number;
    stageNo?: number;
    stageNumber?: number;
    stageName?: string;
    name?: string;
  };

  stageMaster?: {
    stageId?: number;
    id?: number;
    stageNo?: number;
    stageNumber?: number;
    stageName?: string;
    name?: string;
  };

  stageMasterId?: number;
  stageNo?: number;
  stageNumber?: number;
  stageName?: string;
  status?: string;
}

interface StageMasterResponse extends Partial<StageMasterDto> {
  id?: number;
  stageMasterId?: number;
  stageNumber?: number;
  name?: string;
}

interface EquipmentBooking {
  bookingDate?: string;
}

interface NotificationCountResponse {
  data?: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  private readonly TOTAL_PROJECT_STAGES = 11;

  studentName = 'Trainee';
  projectName = 'No Project Assigned';
  daysRemaining = 0;

  currentStageName = 'N/A';
  currentStageNumber = 0;
  totalStages = this.TOTAL_PROJECT_STAGES;
  progressPercent = 0;

  pendingReviewsCount = 0;
  openEnquiriesCount = 0;
  upcomingBookingDate = 'No Bookings';
  unreadNotificationsCount = 0;

  constructor(
    private readonly projectService: ProjectService,
    private readonly notificationService: NotificationService,
    private readonly enquiryService: EnquiryManagementService,
    private readonly equipmentService: EquipmentService
  ) {}

  ngOnInit(): void {
    this.studentName =
      localStorage.getItem('name')?.trim() || 'Trainee';

    const userId = Number(localStorage.getItem('userId'));

    if (!Number.isFinite(userId) || userId <= 0) {
      console.error(
        'A valid userId was not found in localStorage.'
      );
      return;
    }

    this.loadStudentProject(userId);
    this.loadUnreadNotifications(userId);
    this.loadOpenEnquiries(userId);
  }

  private loadStudentProject(userId: number): void {
    forkJoin({
      allProjects: this.projectService.getAllProjects().pipe(
        catchError((err: unknown) => {
          console.error('Failed to load projects:', err);
          return of([] as ProjectTeamDto[]);
        })
      ),
      teamMembers: this.projectService.getAllTeamMembers().pipe(
        catchError((err: unknown) => {
          console.error('Failed to load team members:', err);
          return of([] as TeamMemberDto[]);
        })
      )
    }).subscribe({
      next: ({ allProjects, teamMembers }) => {
        const userProjects = (allProjects || []).filter(p => {
          const isLeader = Number(p.teamLeaderId) === userId;
          const isMember = (teamMembers || []).some(m =>
            Number(m.traineeId) === userId &&
            Number(m.projectId) === Number(p.projectId) &&
            m.isDeleted !== true
          );
          return isLeader || isMember;
        });

        const activeProject = userProjects.find(p =>
          p.projectStatus?.toUpperCase() !== 'COMPLETED'
        ) || userProjects[0] || (allProjects.length > 0 ? (allProjects.find(p => p.projectStatus?.toUpperCase() !== 'COMPLETED') || allProjects[0]) : undefined);

        if (!activeProject) {
          this.resetProjectDetails();
          return;
        }

        this.projectName =
          activeProject.projectName?.trim() || 'Unnamed Project';

        this.daysRemaining =
          this.calculateDaysRemaining(activeProject.deadline);

        const projectId = Number(activeProject.projectId);

        if (!Number.isFinite(projectId) || projectId <= 0) {
          console.error(
            'Invalid projectId received:',
            activeProject.projectId
          );

          this.resetProjectMetrics();
          return;
        }

        localStorage.setItem('projectId', String(projectId));
        this.loadProjectDetails(projectId);
      },
      error: (error: unknown) => {
        console.error('Failed to load project:', error);
        this.resetProjectDetails();
      }
    });
  }

  private loadProjectDetails(projectId: number): void {
    forkJoin({
      stages: this.projectService
        .getAllProjectStages()
        .pipe(
          catchError((error: unknown) => {
            console.error(
              'Failed to load project stages:',
              error
            );

            return of([] as ProjectStageDto[]);
          })
        ),

      stageMasters: this.projectService
        .getAllStageMasters()
        .pipe(
          catchError((error: unknown) => {
            console.error(
              'Failed to load stage masters:',
              error
            );

            return of([] as StageMasterDto[]);
          })
        ),

      bookings: this.equipmentService
        .getBookingsByProjectId(projectId)
        .pipe(
          catchError((error: unknown) => {
            console.error(
              'Failed to load equipment bookings:',
              error
            );

            return of([] as EquipmentBooking[]);
          })
        )
    }).subscribe({
      next: ({ stages, stageMasters, bookings }) => {
        const allStages =
          (stages ?? []) as ProjectStageResponse[];

        const masters =
          (stageMasters ?? []) as StageMasterResponse[];

        const projectStages = allStages.filter(
          (stage: ProjectStageResponse) =>
            this.getProjectId(stage) === projectId
        );

        this.totalStages = this.TOTAL_PROJECT_STAGES;

        this.resolveCurrentStage(
          projectStages,
          masters
        );

        this.calculateProgress(projectStages);
        this.calculatePendingReviews(projectStages);

        this.resolveUpcomingBooking(
          (bookings ?? []) as EquipmentBooking[]
        );

        console.log('Project ID:', projectId);
        console.log('Project stages:', projectStages);
        console.log('Stage masters:', masters);
        console.log(
          'Completed stages:',
          this.getCompletedCount(projectStages)
        );
        console.log('Total stages:', this.totalStages);
        console.log(
          'Current stage number:',
          this.currentStageNumber
        );
        console.log(
          'Current stage name:',
          this.currentStageName
        );
        console.log(
          'Overall progress:',
          `${this.progressPercent}%`
        );
      },
      error: (error: unknown) => {
        console.error(
          'Failed to load dashboard details:',
          error
        );

        this.resetProjectMetrics();
      }
    });
  }

  private resolveCurrentStage(
    projectStages: ProjectStageResponse[],
    stageMasters: StageMasterResponse[]
  ): void {
    if (projectStages.length === 0) {
      this.currentStageName = 'N/A';
      this.currentStageNumber = 0;
      this.progressPercent = 0;
      return;
    }

    const sortedStages = [...projectStages].sort(
      (
        first: ProjectStageResponse,
        second: ProjectStageResponse
      ) =>
        this.getResolvedStageNumber(first, stageMasters) -
        this.getResolvedStageNumber(second, stageMasters)
    );

    const explicitlyCurrentStage = sortedStages.find(
      (stage: ProjectStageResponse) =>
        this.isTrue(stage.currentStage)
    );

    const firstIncompleteStage = sortedStages.find(
      (stage: ProjectStageResponse) =>
        !this.isCompletedStage(stage)
    );

    const finalStage =
      sortedStages[sortedStages.length - 1];

    const currentStage =
      explicitlyCurrentStage ??
      firstIncompleteStage ??
      finalStage;

    const stageId = this.getStageId(currentStage);

    const matchedStageMaster = stageMasters.find(
      (master: StageMasterResponse) =>
        this.getStageMasterId(master) === stageId
    );

    const resolvedStageNumber =
      this.getResolvedStageNumber(
        currentStage,
        stageMasters
      );

    const stagePosition =
      sortedStages.indexOf(currentStage) + 1;

    this.currentStageNumber =
      Number.isFinite(resolvedStageNumber) &&
      resolvedStageNumber > 0 &&
      resolvedStageNumber <= this.TOTAL_PROJECT_STAGES
        ? resolvedStageNumber
        : Math.min(
            this.TOTAL_PROJECT_STAGES,
            Math.max(1, stagePosition)
          );

    const resolvedStageName =
      matchedStageMaster?.stageName ??
      matchedStageMaster?.name ??
      currentStage.stageName ??
      currentStage.stage?.stageName ??
      currentStage.stage?.name ??
      currentStage.stageMaster?.stageName ??
      currentStage.stageMaster?.name;

    this.currentStageName =
      resolvedStageName?.trim() ||
      `Stage ${this.currentStageNumber}`;
  }

  private calculateProgress(
    projectStages: ProjectStageResponse[]
  ): void {
    if (
      projectStages.length === 0 ||
      this.currentStageNumber <= 0
    ) {
      this.progressPercent = 0;
      return;
    }

    const completedStages =
      this.getCompletedCount(projectStages);

    const currentStageRecord =
      projectStages.find(
        (stage: ProjectStageResponse) =>
          this.isTrue(stage.currentStage)
      );

    const currentStageCompleted =
      currentStageRecord
        ? this.isCompletedStage(currentStageRecord)
        : false;

    let progressedStages = completedStages;

    if (
      progressedStages === 0 ||
      this.currentStageNumber > progressedStages
    ) {
      progressedStages = currentStageCompleted
        ? this.currentStageNumber
        : Math.max(1, this.currentStageNumber);
    }

    const calculatedProgress = Math.round(
      (
        progressedStages /
        this.TOTAL_PROJECT_STAGES
      ) * 100
    );

    this.progressPercent = Math.min(
      100,
      Math.max(0, calculatedProgress)
    );
  }

  private getCompletedCount(
    projectStages: ProjectStageResponse[]
  ): number {
    const completedStageNumbers = new Set<number>();

    projectStages.forEach(
      (
        stage: ProjectStageResponse,
        index: number
      ) => {
        if (!this.isCompletedStage(stage)) {
          return;
        }

        const stageId = this.getStageId(stage);

        if (Number.isFinite(stageId) && stageId > 0) {
          completedStageNumbers.add(stageId);
        } else {
          completedStageNumbers.add(index + 1);
        }
      }
    );

    return Math.min(
      this.TOTAL_PROJECT_STAGES,
      completedStageNumbers.size
    );
  }

  private isCompletedStage(
    stage: ProjectStageResponse
  ): boolean {
    const status = this.normalizeStatus(
      stage.submissionStatus ?? stage.status
    );

    return [
      'APPROVED',
      'COMPLETED',
      'COMPLETE',
      'ACCEPTED'
    ].includes(status);
  }

  private calculatePendingReviews(
    projectStages: ProjectStageResponse[]
  ): void {
    const pendingStatuses = new Set<string>([
      'PENDING',
      'SUBMITTED',
      'UNDER_REVIEW',
      'AWAITING_REVIEW'
    ]);

    this.pendingReviewsCount = projectStages.filter(
      (stage: ProjectStageResponse) =>
        pendingStatuses.has(
          this.normalizeStatus(
            stage.submissionStatus ?? stage.status
          )
        )
    ).length;
  }

  private loadUnreadNotifications(userId: number): void {
    this.notificationService
      .getUnreadCount(userId)
      .subscribe({
        next: (response: NotificationCountResponse) => {
          const count = Number(response?.data);

          this.unreadNotificationsCount =
            Number.isFinite(count) && count >= 0
              ? count
              : 0;
        },
        error: (error: unknown) => {
          console.error(
            'Failed to load unread notifications:',
            error
          );

          this.unreadNotificationsCount = 0;
        }
      });
  }

  private loadOpenEnquiries(userId: number): void {
    this.enquiryService
      .getEnquiriesByUserId(userId)
      .subscribe({
        next: (enquiries: EnquiryResponse[]) => {
          if (!Array.isArray(enquiries)) {
            this.openEnquiriesCount = 0;
            return;
          }

          this.openEnquiriesCount = enquiries.filter(
            (enquiry: EnquiryResponse) => {
              const enquiryStatus = String(
                enquiry.enquiryStatus ?? ''
              )
                .trim()
                .toUpperCase()
                .replace(/[\s-]+/g, '_');

              return (
                enquiryStatus !== 'RESOLVED' &&
                enquiryStatus !== 'CLOSED' &&
                enquiryStatus !== 'COMPLETED'
              );
            }
          ).length;
        },
        error: (error: unknown) => {
          console.error(
            'Failed to load enquiries:',
            error
          );

          this.openEnquiriesCount = 0;
        }
      });
  }

  private resolveUpcomingBooking(
    bookings: EquipmentBooking[]
  ): void {
    this.upcomingBookingDate = 'No Bookings';

    if (!Array.isArray(bookings) || bookings.length === 0) {
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcomingBookings = bookings
      .filter((booking: EquipmentBooking) => {
        if (!booking.bookingDate) {
          return false;
        }

        const bookingDate =
          this.parseDate(booking.bookingDate);

        return (
          bookingDate !== null &&
          bookingDate.getTime() >= today.getTime()
        );
      })
      .sort(
        (
          first: EquipmentBooking,
          second: EquipmentBooking
        ) => {
          const firstDate = this.parseDate(
            first.bookingDate ?? ''
          );

          const secondDate = this.parseDate(
            second.bookingDate ?? ''
          );

          return (
            (firstDate?.getTime() ??
              Number.MAX_SAFE_INTEGER) -
            (secondDate?.getTime() ??
              Number.MAX_SAFE_INTEGER)
          );
        }
      );

    const nextBooking = upcomingBookings[0];

    if (!nextBooking?.bookingDate) {
      return;
    }

    const bookingDate = this.parseDate(
      nextBooking.bookingDate
    );

    if (!bookingDate) {
      return;
    }

    this.upcomingBookingDate =
      bookingDate.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
  }

  private calculateDaysRemaining(
    deadline?: string
  ): number {
    if (!deadline) {
      return 0;
    }

    const deadlineDate = this.parseDate(deadline);

    if (!deadlineDate) {
      return 0;
    }

    deadlineDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const millisecondsPerDay =
      1000 * 60 * 60 * 24;

    const difference =
      deadlineDate.getTime() - today.getTime();

    return Math.max(
      0,
      Math.ceil(difference / millisecondsPerDay)
    );
  }

  private getProjectId(
    stage: ProjectStageResponse
  ): number {
    return Number(
      stage.projectId ??
      stage.project?.projectId ??
      stage.project?.id
    );
  }

  private getStageId(
    stage: ProjectStageResponse
  ): number {
    return Number(
      stage.stageId ??
      stage.stageMasterId ??
      stage.stage?.stageId ??
      stage.stage?.id ??
      stage.stageMaster?.stageId ??
      stage.stageMaster?.id
    );
  }

  private getStageMasterId(
    master: StageMasterResponse
  ): number {
    return Number(
      master.stageId ??
      master.stageMasterId ??
      master.id
    );
  }

  private getResolvedStageNumber(
    stage: ProjectStageResponse,
    stageMasters: StageMasterResponse[]
  ): number {
    const stageId = this.getStageId(stage);

    const matchedMaster = stageMasters.find(
      (master: StageMasterResponse) =>
        this.getStageMasterId(master) === stageId
    );

    const stageNumber = Number(
      matchedMaster?.stageNo ??
      matchedMaster?.stageNumber ??
      stage.stageNo ??
      stage.stageNumber ??
      stage.stage?.stageNo ??
      stage.stage?.stageNumber ??
      stage.stageMaster?.stageNo ??
      stage.stageMaster?.stageNumber ??
      stageId
    );

    return Number.isFinite(stageNumber) && stageNumber > 0
      ? stageNumber
      : Number.MAX_SAFE_INTEGER;
  }

  private normalizeStatus(status?: string): string {
    return String(status ?? '')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
  }

  private isTrue(value: unknown): boolean {
    return (
      value === true ||
      String(value).trim().toLowerCase() === 'true' ||
      Number(value) === 1
    );
  }

  private parseDate(value: string): Date | null {
    if (!value) {
      return null;
    }

    const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

    const parsedDate = dateOnlyPattern.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);

    return Number.isNaN(parsedDate.getTime())
      ? null
      : parsedDate;
  }

  private resetProjectDetails(): void {
    this.projectName = 'No Project Assigned';
    this.daysRemaining = 0;
    this.resetProjectMetrics();
  }

  private resetProjectMetrics(): void {
    this.currentStageName = 'N/A';
    this.currentStageNumber = 0;
    this.totalStages = this.TOTAL_PROJECT_STAGES;
    this.progressPercent = 0;
    this.pendingReviewsCount = 0;
    this.upcomingBookingDate = 'No Bookings';
  }
}