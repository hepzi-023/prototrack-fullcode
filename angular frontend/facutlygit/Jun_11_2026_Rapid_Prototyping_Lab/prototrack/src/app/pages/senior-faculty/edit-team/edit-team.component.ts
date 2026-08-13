import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { forkJoin } from 'rxjs';

import { ProjectService } from '../../../core/services/project.service';
import { UserService } from '../../../core/services/user.service';
import { ProjectTeamDto, TeamMemberDto } from '../../../core/models/project';

type TeamStatus = 'Pending' | 'Ongoing' | 'Completed';
type ToastType = 'success' | 'error' | 'info';

interface UserLookup {
  userId?: number;
  name?: string;
}

interface Team {
  projectId: number;
  id: string;
  name: string;
  leaderId: number;
  leader: string;
  memberIds: number[];
  members: string[];
  facultyId: number;
  techStaff: string;
  batchId: number;
  year: number;
  description: string;
  projectStartDate: string;
  deadline: string;
  createdDate: string;
  status: TeamStatus;
}

@Component({
  selector: 'app-edit-team',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './edit-team.component.html',
  styleUrl: './edit-team.component.css'
})
export class EditTeamComponent implements OnInit {
  readonly maxMembers = 15;

  teams: Team[] = [];
  allTeams: Team[] = [];

  searchForm: FormGroup;
  editTeamForm: FormGroup;

  isLoading = false;
  isSaving = false;
  isEditMode = false;
  activeProjectId: number | null = null;

  toastMessage = '';
  toastType: ToastType = 'success';

  private userNameMap = new Map<number, string>();

  constructor(
    private formBuilder: FormBuilder,
    private projectService: ProjectService,
    private userService: UserService
  ) {
    this.searchForm = this.formBuilder.group({
      teamId: [''],
      teamName: ['']
    });

    this.editTeamForm = this.formBuilder.group({
      teamId: [{ value: '', disabled: true }],
      teamName: ['', Validators.required],
      description: [''],
      status: ['Ongoing', Validators.required],
      teamLeaderId: ['', [Validators.required, Validators.min(1)]],
      members: this.formBuilder.array([]),
      facultyId: ['', [Validators.required, Validators.min(1)]],
      batchId: ['', [Validators.required, Validators.min(1)]],
      year: ['', Validators.required],
      projectStartDate: ['', Validators.required],
      projectDeadline: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadTeams();
  }

  get members(): FormArray<FormControl<number | null>> {
    return this.editTeamForm.get('members') as FormArray<
      FormControl<number | null>
    >;
  }

  loadTeams(): void {
    this.isLoading = true;

    forkJoin({
      projects: this.projectService.getAllProjects(),
      teamMembers: this.projectService.getAllTeamMembers(),
      users: this.userService.getAllUsers()
    }).subscribe({
      next: ({ projects, teamMembers, users }) => {
        this.userNameMap.clear();
        (users as UserLookup[]).forEach(user => {
          if (user.userId) {
            this.userNameMap.set(user.userId, user.name ?? `User-${user.userId}`);
          }
        });

        const membersByProject = new Map<number, TeamMemberDto[]>();
        teamMembers.forEach(member => {
          const list = membersByProject.get(member.projectId) ?? [];
          list.push(member);
          membersByProject.set(member.projectId, list);
        });

        this.allTeams = projects.map(project =>
          this.mapProjectToTeam(
            project,
            membersByProject.get(project.projectId ?? 0) ?? []
          )
        );
        this.teams = [...this.allTeams];
        this.isLoading = false;
      },
      error: error => {
        this.isLoading = false;
        console.error('Error loading teams', error);
        this.showToast('Failed to load teams', 'error');
      }
    });
  }

  private mapProjectToTeam(
    project: ProjectTeamDto,
    teamMembers: TeamMemberDto[]
  ): Team {
    const projectId = project.projectId ?? 0;
    const memberIds = teamMembers.map(member => member.traineeId);

    return {
      projectId,
      id: String(projectId),
      name: project.projectName,
      leaderId: project.teamLeaderId,
      leader: this.userNameMap.get(project.teamLeaderId) ?? `User-${project.teamLeaderId}`,
      memberIds,
      members: memberIds.map(
        userId => this.userNameMap.get(userId) ?? `User-${userId}`
      ),
      facultyId: project.facultyId,
      techStaff: this.userNameMap.get(project.facultyId) ?? `User-${project.facultyId}`,
      batchId: project.batchId,
      year: project.year,
      description: project.description ?? '',
      projectStartDate: project.projectStartDate,
      deadline: project.deadline,
      createdDate: project.createdAt ?? project.projectStartDate,
      status: this.normalizeStatus(project.projectStatus)
    };
  }

  private normalizeStatus(status: string): TeamStatus {
    if (status?.toLowerCase() === 'completed') {
      return 'Completed';
    }
    if (status?.toLowerCase() === 'ongoing') {
      return 'Ongoing';
    }
    return 'Pending';
  }

  searchTeams(): void {
    const teamId = String(this.searchForm.get('teamId')?.value ?? '')
      .trim()
      .toLowerCase();
    const teamName = String(this.searchForm.get('teamName')?.value ?? '')
      .trim()
      .toLowerCase();

    this.teams = this.allTeams.filter(team => {
      const matchesId = !teamId || team.id.toLowerCase().includes(teamId);
      const matchesName = !teamName || team.name.toLowerCase().includes(teamName);
      return matchesId && matchesName;
    });
  }

  clearSearch(): void {
    this.searchForm.reset({ teamId: '', teamName: '' });
    this.teams = [...this.allTeams];
  }

  openEditMode(team: Team): void {
    this.activeProjectId = team.projectId;
    this.members.clear();

    team.memberIds.forEach(memberId => {
      this.members.push(
        this.formBuilder.control<number | null>(
          memberId,
          [Validators.required, Validators.min(1)]
        )
      );
    });

    if (this.members.length === 0) {
      this.addMember();
    }

    this.editTeamForm.reset({
      teamId: team.id,
      teamName: team.name,
      description: team.description,
      status: team.status,
      teamLeaderId: team.leaderId,
      facultyId: team.facultyId,
      batchId: team.batchId,
      year: team.year,
      projectStartDate: team.projectStartDate,
      projectDeadline: team.deadline
    });

    this.isEditMode = true;
  }

  addMember(): void {
    if (this.members.length >= this.maxMembers) {
      this.showToast('Maximum 15 members allowed', 'info');
      return;
    }

    this.members.push(
      this.formBuilder.control<number | null>(
        null,
        [Validators.required, Validators.min(1)]
      )
    );
  }

  removeMember(index: number): void {
    if (this.members.length === 1) {
      this.members.at(0).setValue(null);
      return;
    }

    this.members.removeAt(index);
  }

  saveTeam(): void {
    if (this.editTeamForm.invalid || this.activeProjectId === null) {
      this.editTeamForm.markAllAsTouched();
      this.showToast('Please correct the form errors', 'error');
      return;
    }

    const value = this.editTeamForm.getRawValue();
    const payload: ProjectTeamDto = {
      projectId: this.activeProjectId,
      projectName: String(value.teamName).trim(),
      description: String(value.description ?? '').trim(),
      teamLeaderId: Number(value.teamLeaderId),
      facultyId: Number(value.facultyId),
      batchId: Number(value.batchId),
      year: Number(value.year),
      projectStartDate: value.projectStartDate,
      deadline: value.projectDeadline,
      projectStatus: value.status
    };

    this.isSaving = true;
    this.projectService.updateProject(this.activeProjectId, payload).subscribe({
      next: () => {
        this.isSaving = false;
        this.showToast('Team updated successfully', 'success');
        this.closeEditMode();
        this.loadTeams();
      },
      error: error => {
        this.isSaving = false;
        console.error('Error updating team', error);
        const message =
          typeof error.error === 'string'
            ? error.error
            : error.error?.message ?? 'Failed to update team';
        this.showToast(message, 'error');
      }
    });
  }

  closeEditMode(): void {
    this.isEditMode = false;
    this.activeProjectId = null;
    this.members.clear();
    this.editTeamForm.reset();
  }

  formatDate(value: string): string {
    if (!value) {
      return '-';
    }

    const date = new Date(`${value.substring(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('en-GB').format(date);
  }

  isInvalid(controlName: string): boolean {
    const control = this.editTeamForm.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  isMemberInvalid(index: number): boolean {
    const control = this.members.at(index);
    return control.invalid && (control.touched || control.dirty);
  }

  private showToast(message: string, type: ToastType): void {
    this.toastMessage = message;
    this.toastType = type;

    window.setTimeout(() => {
      this.toastMessage = '';
    }, 3000);
  }
}
