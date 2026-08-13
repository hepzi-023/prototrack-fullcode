import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { ProjectService } from '../../../core/services/project.service';
import { UserService } from '../../../core/services/user.service';

import { ProjectTeamDto, ProjectStageDto, StageMasterDto, TeamMemberDto } from '../../../core/models/project';
import { Batch } from '../../../core/models/user';

interface Project {
  id: string;
  projectIdNum: number;
  title: string;
  year: string;
  batch: string;
  faculty: string;
  status: string;
  progress: number;

  teamLeader?: string;
  technicalStaff?: string;

  member1?: string;
  member2?: string;
  member3?: string;

  createdOn?: string;
  startedOn?: string;

  stageStatus?: string;
  stageDeadline?: string;

  projectDeadline?: string;
  projectDescription?: string;
}

interface TimelineStep {
  index: number;
  name: string;
  status: 'completed' | 'active' | 'pending';
}

@Component({
  selector: 'app-project-details',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './sfproject-details.component.html',
  styleUrls: ['./sfproject-details.component.css']
})
export class ProjectDetailsComponent implements OnInit {

  projects: Project[] = [];
  filteredProjects: Project[] = [];

  batches: Batch[] = [];
  faculties: any[] = [];
  years: number[] = [];

  private batchMap = new Map<number, string>();
  private userMap = new Map<number, string>();

  searchText = '';
  selectedYear = '';
  selectedBatch = '';
  selectedFaculty = '';
  selectedStatus = '';

  isModalOpen = false;
  isLoadingModal = false;

  selectedProject: Project = {
    id: '',
    projectIdNum: 0,
    title: '',
    year: '',
    batch: '',
    faculty: '',
    status: '',
    progress: 0
  };

  projectTimelineSteps: TimelineStep[] = [];

  private allStages: ProjectStageDto[] = [];
  private allTeamMembers: TeamMemberDto[] = [];
  private stageMasters: StageMasterDto[] = [];

  constructor(
    private projectService: ProjectService,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    this.loadPageData();
  }

  private loadPageData(): void {
    forkJoin({
      projects: this.projectService.getAllProjects().pipe(catchError(() => of([]))),
      batches: this.userService.getAllBatches().pipe(catchError(() => of([]))),
      users: this.userService.getAllUsers().pipe(catchError(() => of([]))),
      stages: this.projectService.getAllProjectStages().pipe(catchError(() => of([]))),
      teamMembers: this.projectService.getAllTeamMembers().pipe(catchError(() => of([]))),
      stageMasters: this.projectService.getAllStageMasters().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ projects, batches, users, stages, teamMembers, stageMasters }) => {
        this.batches = batches;
        this.allStages = stages;
        this.allTeamMembers = teamMembers;
        this.stageMasters = stageMasters;

        this.batchMap.clear();
        this.batches.forEach(batch => {
          this.batchMap.set(batch.batchId, batch.batchName);
        });

        this.userMap.clear();
        users.forEach((user: any) => {
          const uId = user.userId ?? user.id;
          const uName = user.name ?? user.fullName ?? user.username;
          if (uId) {
            this.userMap.set(uId, uName);
          }
        });

        this.faculties = users.filter((user: any) => {
          const roleName = user.roleName ?? user.role?.roleName;
          const roleId = user.role?.roleId;
          return roleName === 'Technical Faculty' || roleName === 'FACULTY' || roleId === 2;
        });

        this.projects = projects.map(project => this.mapProject(project));
        this.filteredProjects = [...this.projects];

        this.years = [...new Set(projects.map(project => project.year).filter(y => !!y))].sort((a, b) => b - a);
      },
      error: err => {
        console.error('Error loading project details page data', err);
      }
    });
  }

  private mapProject(project: ProjectTeamDto): Project {
    const pId = project.projectId ?? 0;
    const batchName = this.batchMap.get(project.batchId) ?? (project.batchId ? `Batch-${project.batchId}` : 'N/A');
    const facultyName = this.userMap.get(project.facultyId) ?? (project.facultyId ? `Faculty-${project.facultyId}` : 'Unassigned');
    const leaderName = this.userMap.get(project.teamLeaderId) ?? (project.teamLeaderId ? `Leader-${project.teamLeaderId}` : 'N/A');

    const projMembers = this.allTeamMembers.filter(m => m.projectId === pId);
    const memberNames = projMembers.map(m => {
      const uId = m.traineeId ?? (m as any).userId;
      return this.userMap.get(uId) ?? (uId ? `Student-${uId}` : 'N/A');
    });

    const projStages = this.allStages.filter(s => s.projectId === pId);
    const activeStage = projStages.find(s => s.currentStage) || projStages[0];

    let progress = 0;
    if (projStages.length > 0) {
      const approvedCount = projStages.filter(s => s.submissionStatus?.toUpperCase() === 'APPROVED').length;
      progress = Math.round((approvedCount / projStages.length) * 100);
    } else {
      progress = this.getProgressByStatus(project.projectStatus);
    }

    const displayStatus = this.getDisplayStatus(project.projectStatus);

    return {
      id: `PROJ-${pId}`,
      projectIdNum: pId,
      title: project.projectName,
      year: String(project.year || ''),
      batch: batchName,
      faculty: facultyName,
      status: displayStatus,
      progress,
      teamLeader: leaderName,
      technicalStaff: facultyName,
      member1: memberNames[0] || 'N/A',
      member2: memberNames[1] || 'N/A',
      member3: memberNames[2] || 'N/A',
      createdOn: project.createdAt ? String(project.createdAt).split('T')[0] : 'N/A',
      startedOn: project.projectStartDate ? String(project.projectStartDate).split('T')[0] : 'N/A',
      stageStatus: activeStage?.submissionStatus || 'Not Submitted',
      stageDeadline: activeStage?.stageDeadline ? String(activeStage.stageDeadline).split('T')[0] : (project.deadline ? String(project.deadline) : 'N/A'),
      projectDeadline: project.deadline ? String(project.deadline).split('T')[0] : 'N/A',
      projectDescription: project.description || 'No description provided.'
    };
  }

  private getDisplayStatus(status: string): string {
    const normalizedStatus = status?.toUpperCase();
    if (normalizedStatus === 'COMPLETED') {
      return 'Completed';
    }
    if (normalizedStatus === 'ONGOING' || normalizedStatus === 'IN PROGRESS') {
      return 'In Progress';
    }
    return 'Not Started';
  }

  private getProgressByStatus(status: string): number {
    const normalizedStatus = status?.toUpperCase();
    if (normalizedStatus === 'COMPLETED') {
      return 100;
    }
    if (normalizedStatus === 'ONGOING' || normalizedStatus === 'IN PROGRESS') {
      return 60;
    }
    return 0;
  }

  filterProjects(): void {
    this.filteredProjects = this.projects.filter(project => {
      const matchesYear = !this.selectedYear || project.year === this.selectedYear;
      const matchesBatch = !this.selectedBatch || project.batch === this.selectedBatch;
      const matchesFaculty = !this.selectedFaculty || project.faculty === this.selectedFaculty;
      const matchesStatus = !this.selectedStatus || project.status === this.selectedStatus;

      const searchValue = this.searchText.toLowerCase().trim();
      const matchesSearch =
        !searchValue ||
        project.id.toLowerCase().includes(searchValue) ||
        project.title.toLowerCase().includes(searchValue);

      return (
        matchesYear &&
        matchesBatch &&
        matchesFaculty &&
        matchesStatus &&
        matchesSearch
      );
    });
  }

  isInitializingStages = false;
  hasInitializedStages = false;

  openProject(project: Project): void {
    this.selectedProject = { ...project };
    this.isModalOpen = true;
    this.isLoadingModal = true;
    this.hasInitializedStages = false;

    const pId = project.projectIdNum;

    forkJoin({
      teamMembers: this.projectService.getTeamMembersByProjectId(pId).pipe(catchError(() => of([]))),
      stages: this.projectService.getAllProjectStages().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ teamMembers, stages }) => {
        const projStages = stages.filter((s: ProjectStageDto) => s.projectId === pId);
        this.hasInitializedStages = projStages.length > 0;

        const memberNames = (teamMembers || []).map((m: TeamMemberDto) => {
          const uId = m.traineeId ?? (m as any).userId;
          return this.userMap.get(uId) ?? (uId ? `Student-${uId}` : 'N/A');
        });

        this.selectedProject.member1 = memberNames[0] || 'N/A';
        this.selectedProject.member2 = memberNames[1] || 'N/A';
        this.selectedProject.member3 = memberNames[2] || 'N/A';

        const activeStage = projStages.find((s: ProjectStageDto) => s.currentStage) || projStages[0];
        if (activeStage) {
          this.selectedProject.stageStatus = activeStage.submissionStatus || 'Pending';
          this.selectedProject.stageDeadline = activeStage.stageDeadline ? String(activeStage.stageDeadline).split('T')[0] : 'N/A';
        }

        if (projStages.length > 0) {
          const approvedCount = projStages.filter((s: ProjectStageDto) => s.submissionStatus?.toUpperCase() === 'APPROVED').length;
          this.selectedProject.progress = Math.round((approvedCount / projStages.length) * 100);
        }

        this.buildTimelineSteps(projStages);
        this.isLoadingModal = false;
      },
      error: err => {
        console.error('Error fetching project detail details:', err);
        this.isLoadingModal = false;
      }
    });
  }

  initializeProjectStages(projectId: number): void {
    if (!projectId || this.isInitializingStages) return;

    this.isInitializingStages = true;

    this.projectService.initializeProjectStages(projectId).subscribe({
      next: (res) => {
        console.log(`Project ${projectId} stages initialized successfully:`, res);
        this.isInitializingStages = false;
        this.hasInitializedStages = true;
        this.selectedProject.status = 'In Progress';
        window.alert('Project stages initialized successfully! Workflow is now active.');
        this.openProject(this.selectedProject);
      },
      error: (err) => {
        console.error('Failed to initialize project stages:', err);
        this.isInitializingStages = false;
        const msg = typeof err.error === 'string' ? err.error : err.error?.message || 'Stages may already be initialized.';
        window.alert(msg);
        this.openProject(this.selectedProject);
      }
    });
  }

  private buildTimelineSteps(projStages: ProjectStageDto[]): void {
    const defaultSteps = [
      'Problem Statement',
      'Ideation',
      'Design Phase',
      'Development',
      'Testing',
      'Iteration',
      'Prototype',
      'Evaluation',
      'Documentation',
      'Deployment'
    ];

    let foundActive = false;

    this.projectTimelineSteps = defaultSteps.map((stepName, idx) => {
      const stageMatch = projStages.find((s: any) => {
        const stageName = s.stageMaster?.stageName || s.stageName || '';
        return stageName.toLowerCase().includes(stepName.toLowerCase()) || (s.stageId === idx + 1);
      });

      let status: 'completed' | 'active' | 'pending' = 'pending';

      if (stageMatch) {
        if (stageMatch.submissionStatus?.toUpperCase() === 'APPROVED') {
          status = 'completed';
        } else if (stageMatch.currentStage || stageMatch.submissionStatus?.toUpperCase() === 'UNDER_REVIEW') {
          status = 'active';
          foundActive = true;
        } else {
          status = 'pending';
        }
      } else {
        if (!foundActive && idx < 2) {
          status = 'completed';
        } else if (!foundActive && idx === 2) {
          status = 'active';
          foundActive = true;
        } else {
          status = 'pending';
        }
      }

      return {
        index: idx + 1,
        name: stepName,
        status
      };
    });
  }

  closeProject(): void {
    this.isModalOpen = false;
  }

  getProgressColor(progress: number): string {
    if (progress === 100) {
      return 'green-fill';
    }
    if (progress >= 60) {
      return 'blue-fill';
    }
    if (progress >= 30) {
      return 'orange-fill';
    }
    return 'purple-fill';
  }

  get totalProjects(): number {
    return this.filteredProjects.length;
  }

  get completedProjects(): number {
    return this.filteredProjects.filter(
      project => project.status === 'Completed'
    ).length;
  }

  get inProgressProjects(): number {
    return this.filteredProjects.filter(
      project => project.status === 'In Progress'
    ).length;
  }

  get notStartedProjects(): number {
    return this.filteredProjects.filter(
      project => project.status === 'Not Started'
    ).length;
  }
}
