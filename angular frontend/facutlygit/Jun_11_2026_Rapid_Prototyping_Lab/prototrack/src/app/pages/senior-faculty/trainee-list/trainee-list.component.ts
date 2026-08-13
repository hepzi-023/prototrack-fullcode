import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { forkJoin } from 'rxjs';

import { UserService } from '../../../core/services/user.service';
import { ProjectService } from '../../../core/services/project.service';
import { TeamMemberDto } from '../../../core/models/project';

type AssignmentStatus = 'Assigned' | 'Unassigned';
type ModalMode = 'view' | 'edit';
type SortColumn = 'traineeId' | 'name';
type SortDirection = 'asc' | 'desc';
type ToastType = 'success' | 'error' | 'info';

interface RoleEntity {
  roleId: number;
  roleName: string;
}

interface BatchEntity {
  batchId: number;
  batchName: string;
}

interface UserEntity {
  userId?: number;
  name?: string;
  email?: string;
  phone?: string;
  gender?: string;
  year?: number;
  status?: string;
  roleId?: number;
  roleName?: string;
  batchId?: number;
  batchName?: string;
  role?: RoleEntity;
  batch?: BatchEntity;
}

interface TraineeModel {
  userId: number;
  traineeId: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  roleId: number;
  roleName: string;
  batchId: number;
  batchName: string;
  year: number | null;
  status: AssignmentStatus;
  originalUser: UserEntity;
}

@Component({
  selector: 'app-trainee-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './trainee-list.component.html',
  styleUrl: './trainee-list.component.css'
})
export class TraineeListComponent implements OnInit {
  readonly itemsPerPage = 10;

  traineeList: TraineeModel[] = [];
  roles: RoleEntity[] = [];
  batches: BatchEntity[] = [];

  searchText = '';
  selectedStatus = 'All';
  selectedBatch = 'All';

  currentPage = 1;
  sortColumn: SortColumn = 'name';
  sortDirection: SortDirection = 'asc';

  selectedTrainee: TraineeModel | null = null;
  modalMode: ModalMode = 'view';

  isLoading = false;
  isSaving = false;
  isDeleting = false;
  isTraineeModalOpen = false;
  isDeleteModalOpen = false;

  toastMessage = '';
  toastType: ToastType = 'success';

  editTraineeForm: FormGroup;

  constructor(
    private formBuilder: FormBuilder,
    private userService: UserService,
    private projectService: ProjectService
  ) {
    this.editTraineeForm = this.formBuilder.group({
      traineeId: [{ value: '', disabled: true }],
      name: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[a-zA-Z\s.]{2,50}$/)
        ]
      ],
      email: ['', [Validators.required, Validators.email]],
      phone: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[6-9]\d{9}$/)
        ]
      ],
      gender: ['', Validators.required],
      roleId: ['', Validators.required],
      batchId: ['', Validators.required],
      year: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadReferenceData();
    this.loadTrainees();
  }

  private loadReferenceData(): void {
    forkJoin({
      roles: this.userService.getAllRoles(),
      batches: this.userService.getAllBatches()
    }).subscribe({
      next: ({ roles, batches }) => {
        this.roles = roles.filter(
          role => role.roleId === 3 || role.roleId === 6
        );
        this.batches = batches;
      },
      error: error => {
        console.error('Error loading roles or batches', error);
        this.showToast('Failed to load roles or batches', 'error');
      }
    });
  }

  loadTrainees(): void {
    this.isLoading = true;

    forkJoin({
      users: this.userService.getAllUsers(),
      teamMembers: this.projectService.getAllTeamMembers()
    }).subscribe({
      next: ({ users, teamMembers }) => {
        const assignedTraineeIds = new Set<number>(
          teamMembers
            .map((member: TeamMemberDto) => member.traineeId)
            .filter(
              (traineeId): traineeId is number =>
                typeof traineeId === 'number' && traineeId > 0
            )
        );

        this.traineeList = (users as unknown as UserEntity[])
          .filter(user => this.isTrainee(user))
          .map(user => this.mapUserToTrainee(user, assignedTraineeIds));

        this.currentPage = 1;
        this.isLoading = false;
      },
      error: error => {
        console.error('Error loading trainees', error);
        this.traineeList = [];
        this.isLoading = false;
        this.showToast('Failed to load trainees', 'error');
      }
    });
  }

  private isTrainee(user: UserEntity): boolean {
    const roleId = user.roleId ?? user.role?.roleId ?? 0;
    const roleName = (
      user.roleName ?? user.role?.roleName ?? ''
    ).trim().toLowerCase();

    return (
      roleId === 3 ||
      roleId === 6 ||
      roleName === 'scrum' ||
      roleName === 'member'
    );
  }

  private mapUserToTrainee(
    user: UserEntity,
    assignedTraineeIds: Set<number>
  ): TraineeModel {
    const userId = user.userId ?? 0;
    const roleId = user.roleId ?? user.role?.roleId ?? 0;
    const roleName = user.roleName ?? user.role?.roleName ?? 'Not available';
    const batchId = user.batchId ?? user.batch?.batchId ?? 0;
    const batchName = user.batchName ?? user.batch?.batchName ?? 'Not assigned';

    return {
      userId,
      traineeId: String(userId),
      name: user.name ?? '',
      email: user.email ?? '',
      phone: user.phone ?? '',
      gender: user.gender ?? '',
      roleId,
      roleName,
      batchId,
      batchName,
      year: user.year ?? null,
      status: assignedTraineeIds.has(userId) ? 'Assigned' : 'Unassigned',
      originalUser: user
    };
  }

  get totalTrainees(): number {
    return this.traineeList.length;
  }

  get assignedTrainees(): number {
    return this.traineeList.filter(
      trainee => trainee.status === 'Assigned'
    ).length;
  }

  get unassignedTrainees(): number {
    return this.traineeList.filter(
      trainee => trainee.status === 'Unassigned'
    ).length;
  }

  get filteredTrainees(): TraineeModel[] {
    const searchValue = this.searchText.trim().toLowerCase();

    const filteredList = this.traineeList.filter(trainee => {
      const matchesSearch =
        searchValue === '' ||
        trainee.traineeId.toLowerCase().includes(searchValue) ||
        trainee.name.toLowerCase().includes(searchValue);

      const matchesStatus =
        this.selectedStatus === 'All' ||
        trainee.status === this.selectedStatus;

      const matchesBatch =
        this.selectedBatch === 'All' ||
        trainee.batchName === this.selectedBatch;

      return matchesSearch && matchesStatus && matchesBatch;
    });

    return [...filteredList].sort((first, second) => {
      const firstValue = this.sortColumn === 'traineeId'
        ? first.traineeId
        : first.name;
      const secondValue = this.sortColumn === 'traineeId'
        ? second.traineeId
        : second.name;

      const comparison = firstValue.localeCompare(
        secondValue,
        undefined,
        { numeric: true, sensitivity: 'base' }
      );

      return this.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  get totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.filteredTrainees.length / this.itemsPerPage)
    );
  }

  get paginatedTrainees(): TraineeModel[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    return this.filteredTrainees.slice(
      startIndex,
      startIndex + this.itemsPerPage
    );
  }

  get pageStartIndex(): number {
    return (this.currentPage - 1) * this.itemsPerPage;
  }

  onSearchChange(value: string): void {
    this.searchText = value;
    this.currentPage = 1;
  }

  onStatusChange(value: string): void {
    this.selectedStatus = value;
    this.currentPage = 1;
  }

  onBatchChange(value: string): void {
    this.selectedBatch = value;
    this.currentPage = 1;
  }

  sortBy(column: SortColumn): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.currentPage = 1;
  }

  previousPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
    }
  }

  openTraineeModal(trainee: TraineeModel): void {
    this.selectedTrainee = trainee;
    this.populateEditForm(trainee);
    this.modalMode = 'view';
    this.isTraineeModalOpen = true;
  }

  closeTraineeModal(): void {
    if (this.isSaving || this.isDeleting) {
      return;
    }

    this.isTraineeModalOpen = false;
    this.isDeleteModalOpen = false;
    this.selectedTrainee = null;
    this.modalMode = 'view';
    this.editTraineeForm.reset();
  }

  enableEditMode(): void {
    if (!this.selectedTrainee) {
      return;
    }
    this.populateEditForm(this.selectedTrainee);
    this.modalMode = 'edit';
  }

  cancelEdit(): void {
    if (this.selectedTrainee) {
      this.populateEditForm(this.selectedTrainee);
    }
    this.modalMode = 'view';
  }

  private populateEditForm(trainee: TraineeModel): void {
    this.editTraineeForm.reset({
      traineeId: trainee.traineeId,
      name: trainee.name,
      email: trainee.email,
      phone: trainee.phone,
      gender: trainee.gender,
      roleId: trainee.roleId,
      batchId: trainee.batchId,
      year: trainee.year
    });
  }

  saveTraineeChanges(): void {
    if (!this.selectedTrainee) {
      return;
    }

    if (this.editTraineeForm.invalid) {
      this.editTraineeForm.markAllAsTouched();
      this.showToast('Please correct the form errors', 'error');
      return;
    }

    const formValue = this.editTraineeForm.getRawValue();
    const selectedRole = this.roles.find(
      role => role.roleId === Number(formValue.roleId)
    );
    const selectedBatch = this.batches.find(
      batch => batch.batchId === Number(formValue.batchId)
    );

    if (!selectedRole || !selectedBatch) {
      this.showToast('Select a valid role and batch', 'error');
      return;
    }

    const userId = this.selectedTrainee.userId;
    const updatePayload: any = {
      userId,
      name: String(formValue.name).trim(),
      email: String(formValue.email).trim(),
      phone: String(formValue.phone).trim(),
      gender: String(formValue.gender),
      year: Number(formValue.year),
      status: this.selectedTrainee.originalUser.status ?? 'Active',
      role: selectedRole,
      batch: selectedBatch
    };

    this.isSaving = true;

    this.userService.updateUser(userId, updatePayload).subscribe({
      next: () => {
        this.isSaving = false;
        this.modalMode = 'view';
        this.showToast('Trainee updated successfully', 'success');
        this.loadTrainees();
      },
      error: error => {
        this.isSaving = false;
        console.error('Error updating trainee', error);
        this.showToast('Failed to update trainee', 'error');
      }
    });
  }

  openDeleteConfirmation(): void {
    if (this.selectedTrainee) {
      this.isDeleteModalOpen = true;
    }
  }

  closeDeleteConfirmation(): void {
    if (!this.isDeleting) {
      this.isDeleteModalOpen = false;
    }
  }

  confirmDelete(): void {
    if (!this.selectedTrainee) {
      return;
    }

    const userId = this.selectedTrainee.userId;
    this.isDeleting = true;

    this.userService.softDeleteUser(userId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.isDeleteModalOpen = false;
        this.isTraineeModalOpen = false;
        this.selectedTrainee = null;
        this.showToast('Trainee deleted successfully', 'success');
        this.loadTrainees();
      },
      error: error => {
        this.isDeleting = false;
        console.error('Error deleting trainee', error);
        this.showToast('Failed to delete trainee', 'error');
      }
    });
  }

  getInitials(name: string): string {
    if (!name) {
      return 'TR';
    }

    return name
      .trim()
      .split(/\s+/)
      .filter(part => part.length > 0)
      .map(part => part.charAt(0))
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  formatYear(year: number | null): string {
    if (!year) {
      return '-';
    }

    const labels: Record<number, string> = {
      1: '1st Year',
      2: '2nd Year',
      3: '3rd Year',
      4: '4th Year'
    };

    return labels[year] ?? String(year);
  }

  isInvalid(controlName: string): boolean {
    const control = this.editTraineeForm.get(controlName);
    return !!control &&
      control.invalid &&
      (control.touched || control.dirty);
  }

  getFormError(controlName: string): string {
    const control = this.editTraineeForm.get(controlName);

    if (!control?.errors) {
      return '';
    }
    if (control.errors['required']) {
      return 'This field is required';
    }
    if (control.errors['email']) {
      return 'Enter a valid email address';
    }
    if (control.errors['pattern']) {
      if (controlName === 'phone') {
        return 'Enter a valid 10-digit mobile number';
      }
      if (controlName === 'name') {
        return 'Name must contain only letters, spaces, or dots';
      }
    }
    return 'Invalid value';
  }

  private showToast(message: string, type: ToastType): void {
    this.toastMessage = message;
    this.toastType = type;

    window.setTimeout(() => {
      this.toastMessage = '';
    }, 3000);
  }
}
