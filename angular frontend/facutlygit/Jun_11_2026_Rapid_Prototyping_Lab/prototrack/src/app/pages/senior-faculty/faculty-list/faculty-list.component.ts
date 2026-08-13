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
import { ProjectTeamDto } from '../../../core/models/project';

type AssignmentStatus = 'Assigned' | 'Unassigned';
type ModalMode = 'view' | 'edit';
type SortColumn = 'facultyId' | 'name';
type SortDirection = 'asc' | 'desc';
type ToastType = 'success' | 'error' | 'info';

interface RoleEntity {
  roleId: number;
  roleName: string;
}

interface UserEntity {
  userId?: number;
  name?: string;
  email?: string;
  phone?: string;
  gender?: string;
  status?: string;
  roleId?: number;
  roleName?: string;
  role?: RoleEntity;
}

interface FacultyModel {
  userId: number;
  facultyId: number;
  name: string;
  email: string;
  phone: string;
  gender: string;
  roleId: number;
  roleName: string;
  status: AssignmentStatus;
  originalUser: UserEntity;
}

@Component({
  selector: 'app-faculty-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './faculty-list.component.html',
  styleUrl: './faculty-list.component.css'
})
export class FacultyListComponent implements OnInit {
  readonly itemsPerPage = 10;

  facultyList: FacultyModel[] = [];
  roles: RoleEntity[] = [];

  searchText = '';
  selectedStatus = 'All';
  selectedFacultyType = 'All';

  currentPage = 1;
  sortColumn: SortColumn = 'name';
  sortDirection: SortDirection = 'asc';

  selectedFaculty: FacultyModel | null = null;
  modalMode: ModalMode = 'view';

  isLoading = false;
  isSaving = false;
  isDeleting = false;

  isFacultyModalOpen = false;
  isDeleteModalOpen = false;

  toastMessage = '';
  toastType: ToastType = 'success';

  editFacultyForm: FormGroup;

  constructor(
    private formBuilder: FormBuilder,
    private userService: UserService,
    private projectService: ProjectService
  ) {
    this.editFacultyForm = this.formBuilder.group({
      facultyId: [{ value: '', disabled: true }],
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
      roleId: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadRoles();
    this.loadFaculty();
  }

  loadFaculty(): void {
    this.isLoading = true;

    forkJoin({
      users: this.userService.getAllUsers(),
      projects: this.projectService.getAllProjects()
    }).subscribe({
      next: ({ users, projects }) => {
        const assignedFacultyIds = new Set<number>(
          projects
            .map((project: ProjectTeamDto) => project.facultyId)
            .filter(
              (facultyId): facultyId is number =>
                typeof facultyId === 'number' && facultyId > 0
            )
        );

        this.facultyList = (users as unknown as UserEntity[])
          .filter(user => this.isFaculty(user))
          .map(user =>
            this.mapUserToFaculty(user, assignedFacultyIds)
          );

        this.currentPage = 1;
        this.isLoading = false;
      },
      error: error => {
        console.error('Error loading faculty', error);
        this.facultyList = [];
        this.isLoading = false;
        this.showToast('Failed to load faculty members', 'error');
      }
    });
  }

  private isFaculty(user: UserEntity): boolean {
    const roleName = (
      user.roleName ??
      user.role?.roleName ??
      ''
    ).trim().toLowerCase();

    return [
      'admin',
      'senior faculty',
      'technical faculty',
      'lab incharge'
    ].includes(roleName);
  }

  private mapUserToFaculty(
    user: UserEntity,
    assignedFacultyIds: Set<number>
  ): FacultyModel {
    const userId = user.userId ?? 0;
    const roleId = user.roleId ?? user.role?.roleId ?? 0;
    const roleName =
      user.roleName ?? user.role?.roleName ?? 'Not available';

    return {
      userId,
      facultyId: userId,
      name: user.name ?? '',
      email: user.email ?? '',
      phone: user.phone ?? '',
      gender: user.gender ?? '',
      roleId,
      roleName,
      status: assignedFacultyIds.has(userId)
        ? 'Assigned'
        : 'Unassigned',
      originalUser: user
    };
  }

  loadRoles(): void {
    this.userService.getAllRoles().subscribe({
      next: roles => {
        const allowedRoles = [
          'admin',
          'senior faculty',
          'technical faculty',
          'lab incharge'
        ];

        this.roles = roles.filter(role =>
          allowedRoles.includes(
            role.roleName.trim().toLowerCase()
          )
        );
      },
      error: error => {
        console.error('Error loading roles', error);
        this.showToast('Failed to load faculty roles', 'error');
      }
    });
  }

  get totalFaculty(): number {
    return this.facultyList.length;
  }

  get assignedFaculty(): number {
    return this.facultyList.filter(
      faculty => faculty.status === 'Assigned'
    ).length;
  }

  get unassignedFaculty(): number {
    return this.facultyList.filter(
      faculty => faculty.status === 'Unassigned'
    ).length;
  }

  get filteredFaculty(): FacultyModel[] {
    const searchValue = this.searchText.trim().toLowerCase();

    const filteredList = this.facultyList.filter(faculty => {
      const matchesSearch =
        searchValue === '' ||
        String(faculty.facultyId).includes(searchValue) ||
        faculty.name.toLowerCase().includes(searchValue);

      const matchesStatus =
        this.selectedStatus === 'All' ||
        faculty.status === this.selectedStatus;

      const matchesFacultyType =
        this.selectedFacultyType === 'All' ||
        faculty.roleName.trim().toLowerCase() ===
          this.selectedFacultyType.trim().toLowerCase();

      return matchesSearch && matchesStatus && matchesFacultyType;
    });

    return [...filteredList].sort((firstFaculty, secondFaculty) => {
      const firstValue = this.sortColumn === 'facultyId'
        ? String(firstFaculty.facultyId)
        : firstFaculty.name;

      const secondValue = this.sortColumn === 'facultyId'
        ? String(secondFaculty.facultyId)
        : secondFaculty.name;

      const comparison = firstValue.localeCompare(
        secondValue,
        undefined,
        { numeric: true, sensitivity: 'base' }
      );

      return this.sortDirection === 'asc'
        ? comparison
        : -comparison;
    });
  }

  get totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.filteredFaculty.length / this.itemsPerPage)
    );
  }

  get paginatedFaculty(): FacultyModel[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;

    return this.filteredFaculty.slice(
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

  onFacultyTypeChange(value: string): void {
    this.selectedFacultyType = value;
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

  openFacultyModal(faculty: FacultyModel): void {
    this.selectedFaculty = faculty;
    this.populateEditForm(faculty);
    this.modalMode = 'view';
    this.isFacultyModalOpen = true;
  }

  closeFacultyModal(): void {
    if (this.isSaving || this.isDeleting) {
      return;
    }

    this.isFacultyModalOpen = false;
    this.isDeleteModalOpen = false;
    this.selectedFaculty = null;
    this.modalMode = 'view';
    this.editFacultyForm.reset();
  }

  enableEditMode(): void {
    if (!this.selectedFaculty) {
      return;
    }

    this.populateEditForm(this.selectedFaculty);
    this.modalMode = 'edit';
  }

  cancelEdit(): void {
    if (this.selectedFaculty) {
      this.populateEditForm(this.selectedFaculty);
    }

    this.modalMode = 'view';
  }

  private populateEditForm(faculty: FacultyModel): void {
    this.editFacultyForm.reset({
      facultyId: faculty.facultyId,
      name: faculty.name,
      email: faculty.email,
      phone: faculty.phone,
      gender: faculty.gender,
      roleId: faculty.roleId
    });
  }

  saveFacultyChanges(): void {
    if (!this.selectedFaculty) {
      return;
    }

    if (this.editFacultyForm.invalid) {
      this.editFacultyForm.markAllAsTouched();
      this.showToast('Please correct the form errors', 'error');
      return;
    }

    const formValue = this.editFacultyForm.getRawValue();
    const selectedRole = this.roles.find(
      role => role.roleId === Number(formValue.roleId)
    );

    if (!selectedRole) {
      this.showToast('Please select a valid role', 'error');
      return;
    }

    const userId = this.selectedFaculty.userId;
    const updatePayload: any = {
      userId,
      name: formValue.name.trim(),
      email: formValue.email.trim(),
      phone: formValue.phone,
      gender: formValue.gender,
      role: {
        roleId: selectedRole.roleId,
        roleName: selectedRole.roleName
      },
      status: this.selectedFaculty.originalUser.status ?? 'Active'
    };

    this.isSaving = true;

    this.userService.updateUser(userId, updatePayload).subscribe({
      next: () => {
        this.isSaving = false;
        this.modalMode = 'view';
        this.showToast('Faculty updated successfully', 'success');
        this.loadFaculty();
      },
      error: error => {
        this.isSaving = false;
        console.error('Error updating faculty', error);
        this.showToast('Failed to update faculty', 'error');
      }
    });
  }

  openDeleteConfirmation(): void {
    if (this.selectedFaculty) {
      this.isDeleteModalOpen = true;
    }
  }

  closeDeleteConfirmation(): void {
    if (!this.isDeleting) {
      this.isDeleteModalOpen = false;
    }
  }

  confirmDelete(): void {
    if (!this.selectedFaculty) {
      return;
    }

    const userId = this.selectedFaculty.userId;
    this.isDeleting = true;

    this.userService.softDeleteUser(userId).subscribe({
      next: () => {
        this.isDeleting = false;
        this.isDeleteModalOpen = false;
        this.isFacultyModalOpen = false;
        this.selectedFaculty = null;
        this.showToast('Faculty deleted successfully', 'success');
        this.loadFaculty();
      },
      error: error => {
  this.isDeleting = false;

  console.error('Delete status:', error.status);
  console.error('Delete URL:', error.url);
  console.error('Delete response:', error.error);
  console.error('Complete delete error:', error);

  const message =
    typeof error.error === 'string'
      ? error.error
      : error.error?.message ?? 'Failed to delete faculty';

  this.showToast(message, 'error');
}
    });
  }

  getInitials(name: string): string {
    if (!name) {
      return 'NA';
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

  isInvalid(controlName: string): boolean {
    const control = this.editFacultyForm.get(controlName);

    return !!control &&
      control.invalid &&
      (control.touched || control.dirty);
  }

  getFormError(controlName: string): string {
    const control = this.editFacultyForm.get(controlName);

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
