import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { OverviewComponent } from './overview/overview.component';
import { StageTrackerComponent } from './stage-tracker/stage-tracker.component';
import { EquipmentBookingComponent } from './equipment-booking/equipment-booking.component';
import { ComponentBookingComponent } from './component-booking/component-booking.component';
import { ToolsComponent } from './tools/tools.component';
import { ReturnsComponent } from './returns/returns.component';

import {
  ProjectStageDto,
  ProjectTeamDto,
  StageMasterDto,
  TeamMemberDto
} from '../../../core/models/project';

import {
  ProjectService
} from '../../../core/services/project.service';

import {
  UserService
} from '../../../core/services/user.service';

type ProjectView =
  | 'overview'
  | 'stage-detail'
  | 'equipment-booking'
  | 'component-booking'
  | 'tools'
  | 'returns';

type StageStatus =
  | 'completed'
  | 'in-progress'
  | 'locked';

// export interface Project {
//   id: string;
//   projectId?: number;
//   name: string;
//   status: string;
//   progress: number;
//   currentStage: string;
//   daysRemaining: number;
//   startDate: string;
//   submissionDate: string;
// }
export interface Project {
  id: string;
  projectId?: number;
  facultyId?: number;
  teamLeaderId?: number;
  name: string;
  status: string;
  progress: number;
  currentStage: string;
  daysRemaining: number;
  startDate: string;
  submissionDate: string;
}
export interface FacultyGuide {
  initials: string;
  name: string;
  designation: string;
  department: string;
}

export interface TeamLeader {
  initials: string;
  name: string;
  role: string;
}

export interface TeamMember {
  id: number;
  initials: string;
  name: string;
  role?: string;
  color: string;
}

export interface ProjectStage {
  number: number;
  name: string;
  status: StageStatus;
  summary: string;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  tasks: string[];
}

export interface VersionFile {
  name: string;
  size: string;
}

export interface VersionHistory {
  id: number;
  stageNumber: number;
  version: number;
  submittedOn: string;
  status: string;
  files: VersionFile[];
  remarks?: string;
  facultyRemarks?: string;
}

@Component({
  selector: 'app-ongoing-projects',
  standalone: true,
  imports: [
    CommonModule,
    OverviewComponent,
    StageTrackerComponent,
    EquipmentBookingComponent,
    ComponentBookingComponent,
    ToolsComponent,
    ReturnsComponent
  ],
  templateUrl: './ongoing-projects.component.html',
  styleUrl: './ongoing-projects.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OngoingProjectsComponent
  implements OnInit, OnDestroy {

  activeView: ProjectView = 'overview';

  selectedStageNumber = 1;

  memberRole = '';
  isScrumMaster = false;
  isLoading = true;
  hasProject = false;
  accessDeniedMessage = '';

  private readonly subscriptions = new Subscription();

  // project: Project = {
  //   id: '',
  //   projectId: undefined,
  //   name: '',
  //   status: '',
  //   progress: 0,
  //   currentStage: '',
  //   daysRemaining: 0,
  //   startDate: '',
  //   submissionDate: ''
  // };
project: Project = {
  id: '',
  projectId: undefined,
  facultyId: undefined,
  teamLeaderId: undefined,
  name: '',
  status: '',
  progress: 0,
  currentStage: '',
  daysRemaining: 0,
  startDate: '',
  submissionDate: ''
};
  facultyGuide: FacultyGuide = {
    initials: '',
    name: '',
    designation: '',
    department: ''
  };

  teamLeader: TeamLeader = {
    initials: '',
    name: '',
    role: ''
  };

  teamMembers: TeamMember[] = [];
  stages: ProjectStage[] = [];
  versionHistory: VersionHistory[] = [];

  constructor(
    private readonly projectService: ProjectService,
    private readonly userService: UserService,
    private readonly route: ActivatedRoute,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadOngoingProject();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get currentStageNumber(): number {
    const currentStage = this.stages.find(
      (stage: ProjectStage) => stage.status === 'in-progress'
    );

    return currentStage?.number ?? this.selectedStageNumber ?? 1;
  }

  navigateTo(view: ProjectView): void {
    this.accessDeniedMessage = '';
    this.activeView = view;

    this.changeDetector.markForCheck();
  }

  openStageDetail(stageNumber: number): void {
    const selectedStageExists = this.stages.some(
      (stage: ProjectStage) => stage.number === stageNumber
    );

    this.selectedStageNumber = selectedStageExists
      ? stageNumber
      : this.currentStageNumber;

    this.accessDeniedMessage = '';
    this.activeView = 'stage-detail';

    this.changeDetector.markForCheck();
  }

  loadOngoingProject(): void {
    this.isLoading = true;
    this.hasProject = false;
    this.changeDetector.markForCheck();

    const userId = Number(localStorage.getItem('userId'));

    const routeProjectId = Number(
      this.route.snapshot.queryParamMap.get('projectId') ??
      this.route.snapshot.paramMap.get('projectId') ??
      localStorage.getItem('projectId')
    );

    const subscription = forkJoin({
      allProjects: this.projectService.getAllProjects().pipe(
        catchError(err => {
          console.error('Failed to load projects', err);
          return of([] as ProjectTeamDto[]);
        })
      ),
      allTeamMembers: this.projectService.getAllTeamMembers().pipe(
        catchError(err => {
          console.error('Failed to load team members', err);
          return of([] as TeamMemberDto[]);
        })
      ),
      allUsers: this.userService.getAllUsers().pipe(
        catchError(err => {
          console.error('Failed to load users', err);
          return of([] as any[]);
        })
      ),
      allStages: this.projectService.getAllProjectStages().pipe(
        catchError(err => {
          console.error('Failed to load stages', err);
          return of([] as ProjectStageDto[]);
        })
      ),
      allStageMasters: this.projectService.getAllStageMasters().pipe(
        catchError(err => {
          console.error('Failed to load stage masters', err);
          return of([] as StageMasterDto[]);
        })
      )
    }).subscribe({
      next: ({ allProjects, allTeamMembers, allUsers, allStages, allStageMasters }) => {
        let matchedProject: ProjectTeamDto | undefined;

        if (Number.isFinite(routeProjectId) && routeProjectId > 0) {
          matchedProject = allProjects.find(p => Number(p.projectId) === routeProjectId);
        }

        if (!matchedProject && Number.isFinite(userId) && userId > 0) {
          const userProjects = allProjects.filter(p => {
            const isLeader = Number(p.teamLeaderId) === userId;
            const isMember = allTeamMembers.some(m =>
              Number(m.traineeId) === userId &&
              Number(m.projectId) === Number(p.projectId) &&
              m.isDeleted !== true
            );
            return isLeader || isMember;
          });

          matchedProject = userProjects.find(p =>
            p.projectStatus?.toUpperCase() !== 'COMPLETED'
          ) || userProjects[0];
        }

        if (!matchedProject && allProjects.length > 0) {
          matchedProject = allProjects.find(p =>
            p.projectStatus?.toUpperCase() !== 'COMPLETED'
          ) || allProjects[0];
        }

        if (!matchedProject) {
          this.isLoading = false;
          this.hasProject = false;
          this.changeDetector.markForCheck();
          return;
        }

        const projectId = Number(matchedProject.projectId);
        localStorage.setItem('projectId', String(projectId));
        this.hasProject = true;

        // Determine user role in this project
        const userMembership = allTeamMembers.find(m =>
          Number(m.traineeId) === userId &&
          Number(m.projectId) === projectId &&
          m.isDeleted !== true
        );

        const isLeader = Number(matchedProject.teamLeaderId) === userId;
        const role = userMembership?.memberRole?.trim() || (isLeader ? 'Team Leader' : 'Member');
        this.memberRole = role;
        this.isScrumMaster = role.toLowerCase() === 'scrum' || isLeader;

        // Project Stages & Stage Masters for this project
        const projectStages = allStages.filter(s => Number(s.projectId) === projectId);

        let effectiveMasters = allStageMasters.filter(m => Number(m.stageId) > 0);
        if (effectiveMasters.length === 0) {
          const map = new Map<number, StageMasterDto>();
          projectStages.forEach(ps => {
            const sm = (ps as any).stageMaster;
            if (sm && sm.stageId) {
              map.set(Number(sm.stageId), {
                stageId: Number(sm.stageId),
                stageNo: Number(sm.stageNo || sm.stageNumber || 1),
                stageName: sm.stageName || sm.name || `Stage ${sm.stageId}`,
                description: sm.description || ''
              });
            }
          });
          effectiveMasters = Array.from(map.values());
        }

        effectiveMasters.sort((a, b) => Number(a.stageNo) - Number(b.stageNo));

        // Map Stages
        const mappedStages: ProjectStage[] = effectiveMasters.map((sm, index) => {
          const ps = projectStages
            .filter(s => Number(s.stageId ?? (s as any).stageMaster?.stageId) === Number(sm.stageId))
            .sort((a, b) => Number(b.versionNo || 0) - Number(a.versionNo || 0))[0];

          const rawStatus = (ps?.submissionStatus ?? ps?.status ?? '').toUpperCase();
          let status: StageStatus = 'locked';
          if (['APPROVED', 'COMPLETED', 'COMPLETE', 'ACCEPTED'].includes(rawStatus)) {
            status = 'completed';
          } else if (ps?.currentStage === true || ['IN_PROGRESS', 'PENDING', 'SUBMITTED', 'UNDER_REVIEW', 'REJECTED', 'REWORK_REQUIRED'].includes(rawStatus) || (index === 0 && !rawStatus)) {
            status = 'in-progress';
          } else {
            status = 'locked';
          }

          const days = ps?.stageDeadline
            ? this.calculateDaysRemaining(ps.stageDeadline)
            : (status === 'completed' ? 0 : this.calculateDaysRemaining(matchedProject!.deadline));

          return {
            number: Number(sm.stageNo),
            name: sm.stageName,
            status: status,
            summary: sm.description || '',
            startDate: index === 0
              ? this.formatDate(matchedProject!.projectStartDate ?? matchedProject!.createdAt)
              : this.formatDate(ps?.createdAt),
            endDate: this.formatDate(ps?.stageDeadline ?? matchedProject!.deadline),
            daysRemaining: days,
            tasks: []
          };
        });

        // Ensure at least one stage is in-progress if none are in-progress and some are locked
        const hasInProgress = mappedStages.some(s => s.status === 'in-progress');
        if (!hasInProgress && mappedStages.length > 0) {
          const firstLocked = mappedStages.find(s => s.status === 'locked');
          if (firstLocked) {
            firstLocked.status = 'in-progress';
          }
        }

        this.stages = mappedStages;

        const inProgressStage = mappedStages.find(s => s.status === 'in-progress');
        const currentStageName = inProgressStage?.name || (mappedStages[0]?.name ?? 'Development');
        this.selectedStageNumber = inProgressStage?.number || 1;

        const completedCount = mappedStages.filter(s => s.status === 'completed').length;
        const totalCount = mappedStages.length || 1;
        const progress = Math.min(100, Math.round((completedCount / totalCount) * 100));

        // this.project = {
        //   id: `PRJ-${String(projectId).padStart(3, '0')}`,
        //   projectId: projectId,
        //   name: matchedProject.projectName?.trim() || 'Untitled Project',
        //   status: this.formatDisplayStatus(matchedProject.projectStatus),
        //   progress: progress,
        //   currentStage: currentStageName,
        //   daysRemaining: this.calculateDaysRemaining(matchedProject.deadline),
        //   startDate: this.formatDate(matchedProject.projectStartDate ?? matchedProject.createdAt),
        //   submissionDate: this.formatDate(matchedProject.deadline)
        // };
this.project = {
  id: `PRJ-${String(projectId).padStart(3, '0')}`,
  projectId: projectId,
  facultyId: Number(matchedProject.facultyId),
  teamLeaderId: Number(matchedProject.teamLeaderId),
  name: matchedProject.projectName?.trim() || 'Untitled Project',
  status: this.formatDisplayStatus(matchedProject.projectStatus),
  progress: progress,
  currentStage: currentStageName,
  daysRemaining: this.calculateDaysRemaining(
    matchedProject.deadline
  ),
  startDate: this.formatDate(
    matchedProject.projectStartDate ?? matchedProject.createdAt
  ),
  submissionDate: this.formatDate(
    matchedProject.deadline
  )
};
        // Users Lookup Map
        const userMap = new Map<number, any>();
        allUsers.forEach(u => {
          const uId = Number(u.userId ?? u.id);
          if (uId) userMap.set(uId, u);
        });

        // Faculty Guide
        const facultyUser = userMap.get(Number(matchedProject.facultyId));
        const facultyName = facultyUser?.name || facultyUser?.fullName || `Faculty Guide #${matchedProject.facultyId}`;
        this.facultyGuide = {
          initials: this.getInitials(facultyName),
          name: facultyName,
          designation: facultyUser?.roleName || facultyUser?.role?.roleName || 'Faculty Guide',
          department: facultyUser?.department || 'Engineering'
        };

        // Team Leader
        const leaderUser = userMap.get(Number(matchedProject.teamLeaderId));
        const leaderName = leaderUser?.name || leaderUser?.fullName || `Team Leader #${matchedProject.teamLeaderId}`;
        this.teamLeader = {
          initials: this.getInitials(leaderName),
          name: leaderName,
          role: 'Team Leader'
        };

        // Team Members
        const projectTeamMembers = allTeamMembers.filter(m =>
          Number(m.projectId) === projectId && m.isDeleted !== true
        );

        const colors = ['green', 'orange', 'purple', 'blue', 'teal', 'pink', 'indigo'];
        this.teamMembers = projectTeamMembers.map((m, idx) => {
          const u = userMap.get(Number(m.traineeId));
          const mName = u?.name || u?.fullName || `Trainee #${m.traineeId}`;
          return {
            id: Number(m.teamMemberId ?? m.traineeId),
            initials: this.getInitials(mName),
            name: mName,
            role: m.memberRole || 'Team Member',
            color: colors[idx % colors.length]
          };
        });

        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load ongoing project', err);
        this.isLoading = false;
        this.hasProject = false;
        this.changeDetector.markForCheck();
      }
    });

    this.subscriptions.add(subscription);
  }

  private calculateDaysRemaining(deadline?: string): number {
    if (!deadline) {
      return 0;
    }

    const deadlineDate = new Date(deadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      return 0;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    deadlineDate.setHours(0, 0, 0, 0);

    const diffMs = deadlineDate.getTime() - today.getTime();
    return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }

  private formatDate(dateValue?: string | null): string {
    if (!dateValue) {
      return 'Not Available';
    }

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return dateValue;
    }

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(date);
  }

  private formatDisplayStatus(status?: string | null): string {
    if (!status) {
      return 'In Progress';
    }

    const normalized = status.trim().toUpperCase();
    if (normalized === 'COMPLETED') {
      return 'Completed';
    }
    if (normalized === 'ONGOING' || normalized === 'IN_PROGRESS') {
      return 'In Progress';
    }

    return status
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, char => char.toUpperCase());
  }

  private getInitials(name?: string | null): string {
    if (!name?.trim()) {
      return 'NA';
    }

    const ignoredTitles = ['dr', 'dr.', 'mr', 'mr.', 'mrs', 'mrs.', 'ms', 'ms.'];
    const words = name
      .trim()
      .split(/\s+/)
      .filter(w => !ignoredTitles.includes(w.toLowerCase()));

    if (words.length === 0) {
      return 'NA';
    }

    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }

    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }
}