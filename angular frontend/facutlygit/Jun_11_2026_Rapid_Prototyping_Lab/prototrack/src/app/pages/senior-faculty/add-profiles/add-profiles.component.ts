import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  OnInit,
  ViewChild
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  FormsModule
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize, forkJoin } from 'rxjs';
import * as XLSX from 'xlsx';

import { UserService } from '../../../core/services/user.service';
import {
  Batch,
  RegisterUserRequest,
  Role
} from '../../../core/models/user';

type ProfileTab = 'trainee' | 'faculty';
type ToastType = 'success' | 'error' | 'info';

@Component({
  selector: 'app-add-profiles',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule
  ],
  templateUrl: './add-profiles.component.html',
  styleUrl: './add-profiles.component.css'
})
export class AddProfilesComponent implements OnInit {
  allowOnlyFourDigits(event: Event): void {
  const input = event.target as HTMLInputElement;

  const numericValue = input.value
    .replace(/\D/g, '')
    .slice(0, 4);

  input.value = numericValue;

  this.traineeForm
    .get('traineeYear')
    ?.setValue(
      numericValue,
      {
        emitEvent: false
      }
    );
}

  @ViewChild('excelFileInput')
  excelFileInput?: ElementRef<HTMLInputElement>;

  activeTab: ProfileTab = 'trainee';

  traineeForm: FormGroup;
  facultyForm: FormGroup;

  roles: Role[] = [];
  batches: Batch[] = [];
  facultyRoles: Role[] = [];

  traineeRoleId: number | null = null;
  traineeRoleName = '';

  isLoadingMasterData = false;
  isSaving = false;
  isUploading = false;

  masterDataError = '';

  showTraineePassword = false;
  showTraineeConfirmPassword = false;
  showFacultyPassword = false;
  showFacultyConfirmPassword = false;

  toastMessage = '';
  toastType: ToastType = 'success';

  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private fb: FormBuilder,
    private userService: UserService
  ) {
    this.traineeForm = this.createTraineeForm();
    this.facultyForm = this.createFacultyForm();
  }

  ngOnInit(): void {
    this.loadMasterData();
  }

  private createTraineeForm(): FormGroup {
  return this.fb.group({
    traineeId: [
      '',
      [
        Validators.pattern(/^[a-zA-Z0-9_-]{2,30}$/)
      ]
    ],

    traineeName: [
      '',
      [
        Validators.required,
        Validators.pattern(/^[a-zA-Z\s.]{2,100}$/)
      ]
    ],

    traineeEmail: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(150)
      ]
    ],

    traineeBatchId: [
      null,
      Validators.required
    ],

    traineeYear: [
      '',
      [
        Validators.required,
        Validators.pattern(/^\d{4}$/)
      ]
    ],

    traineePhone: [
      '',
      [
        Validators.required,
        Validators.pattern(/^[0-9]{10}$/)
      ]
    ],

    traineeDob: [
      '',
      Validators.required
    ],

    traineeGender: [
      '',
      Validators.required
    ],

    traineePassword: [
      'trainee123',
      Validators.required
    ],

    traineeConfirmPassword: [
      'trainee123',
      Validators.required
    ]
  });
}

  private createFacultyForm(): FormGroup {
    return this.fb.group({
    facultyId: [
      '',
      [
        Validators.required,
        Validators.pattern(/^[a-zA-Z0-9_-]{2,30}$/)
      ]
    ],
    
      facultyName: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[a-zA-Z\s.]{2,100}$/)
        ]
      ],

      facultyEmail: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.maxLength(150)
        ]
      ],

      facultyPhone: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{10}$/)
        ]
      ],

      facultyGender: [
        '',
        Validators.required
      ],

      facultyRoleId: [
        null,
        Validators.required
      ],

      /*
       * The current backend requires a valid batch
       * for both trainees and faculty.
       */
      facultyBatchId: [
        null,
        Validators.required
      ],

      facultyPassword: [
        'faculty123',
        Validators.required
      ],

      facultyConfirmPassword: [
        'faculty123',
        Validators.required
      ]
    });
  }

  /**
   * Loads roles and batches from:
   *
   * GET http://localhost:8081/api/roles
   * GET http://localhost:8081/api/batches
   */
  loadMasterData(): void {
    this.isLoadingMasterData = true;
    this.masterDataError = '';

    forkJoin({
      roles: this.userService.getAllRoles(),
      batches: this.userService.getAllBatches()
    })
      .pipe(
        finalize(() => {
          this.isLoadingMasterData = false;
        })
      )
      .subscribe({
        next: ({ roles, batches }) => {
          this.roles = Array.isArray(roles)
            ? roles
            : [];

          this.batches = Array.isArray(batches)
            ? batches
            : [];

          console.log(
            'Roles returned from backend:',
            this.roles
          );

          console.log(
            'Batches returned from backend:',
            this.batches
          );

          this.configureRoleLists();

          if (this.roles.length === 0) {
            this.masterDataError =
              'No roles are available in the backend.';
            return;
          }

          if (this.batches.length === 0) {
            this.masterDataError =
              'No batches are available in the backend.';
            return;
          }

          if (this.traineeRoleId === null) {
            this.masterDataError =
              'A Member or Trainee role was not found in the backend.';
            return;
          }

          if (this.facultyRoles.length === 0) {
            this.masterDataError =
              'No valid faculty roles were found in the backend.';
          }
        },

        error: (error: HttpErrorResponse) => {
          console.error(
            'Failed to load roles and batches:',
            error
          );

          this.roles = [];
          this.batches = [];
          this.facultyRoles = [];
          this.traineeRoleId = null;
          this.traineeRoleName = '';

          this.masterDataError =
            'Unable to load roles and batches. Check whether the user service is running on port 8081.';
        }
      });
  }

  reloadMasterData(): void {
    this.loadMasterData();
  }

  /**
   * Backend role mapping:
   *
   * Member = Trainee
   *
   * Faculty dropdown:
   * Technical Faculty
   * Lab Incharge
   * Senior Faculty
   */
  private configureRoleLists(): void {
    const traineeRole = this.roles.find((role) =>
      this.isTraineeRole(role.roleName)
    );

    this.traineeRoleId =
      traineeRole?.roleId ?? null;

    /*
     * The backend role is Member, but the page
     * displays the role as Trainee.
     */
    this.traineeRoleName = traineeRole
      ? 'Trainee'
      : '';

    const allowedFacultyRoles = [
      'technical faculty',
      'lab incharge',
      'senior faculty'
    ];

    this.facultyRoles = this.roles.filter((role) => {
      const normalizedRoleName =
        this.normalizeRoleName(role.roleName);

      return allowedFacultyRoles.includes(
        normalizedRoleName
      );
    });
  }

  /**
   * The backend currently identifies trainees
   * through the Member role.
   */
  private isTraineeRole(
    roleName: string | null | undefined
  ): boolean {
    const normalizedRoleName =
      this.normalizeRoleName(roleName);

    return (
      normalizedRoleName === 'trainee' ||
      normalizedRoleName === 'member'
    );
  }

  private normalizeRoleName(
    roleName: string | null | undefined
  ): string {
    return String(roleName ?? '')
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ');
  }

  changeTab(tab: ProfileTab): void {
    if (this.isSaving || this.isUploading) {
      return;
    }

    this.activeTab = tab;
  }

  get activeForm(): FormGroup {
    return this.activeTab === 'trainee'
      ? this.traineeForm
      : this.facultyForm;
  }

  isInvalid(
    form: FormGroup,
    controlName: string
  ): boolean {
    const control = form.get(controlName);

    return !!control &&
      control.invalid &&
      (control.touched || control.dirty);
  }

  getError(
    form: FormGroup,
    controlName: string
  ): string {
    const control = form.get(controlName);

    if (!control?.errors) {
      return '';
    }

    if (control.errors['required']) {
      return 'This field is required';
    }
    if (
      controlName === 'traineeYear' &&
      control.errors['pattern']
    ) {
      return 'Enter a valid 4-digit year';
    }

    if (control.errors['email']) {
      return 'Please enter a valid email address';
    }

    if (control.errors['maxlength']) {
      return 'The entered value is too long';
    }

    if (control.errors['min']) {
      return 'The selected value is too low';
    }

    if (control.errors['max']) {
      return 'The selected value is too high';
    }

    if (control.errors['passwordMismatch']) {
      return 'Passwords do not match';
    }

if (control.errors['pattern']) {
  const normalizedControlName =
    controlName.toLowerCase();

  if (normalizedControlName.includes('phone')) {
    return 'Enter a valid 10-digit mobile number';
  }

  if (normalizedControlName.includes('id')) {
    return 'ID may contain letters, numbers, hyphens, and underscores';
  }

  if (normalizedControlName.includes('name')) {
    return 'Name should contain only letters, spaces, or dots';
  }
}

    return 'Invalid value';
  }

  saveDetails(): void {
    if (
      this.isSaving ||
      this.isUploading ||
      this.isLoadingMasterData
    ) {
      return;
    }

    const form = this.activeForm;

    this.clearPasswordMismatchError(form);

    if (form.invalid) {
      form.markAllAsTouched();

      this.showToast(
        'Please correct the form errors before saving.',
        'error'
      );

      return;
    }

    if (this.activeTab === 'trainee') {
      this.saveTrainee();
      return;
    }

    this.saveFaculty();
  }

  private saveTrainee(): void {
    const passwordsAreEqual =
      this.passwordsMatch(
        this.traineeForm,
        'traineePassword',
        'traineeConfirmPassword'
      );

    if (!passwordsAreEqual) {
      return;
    }

    if (this.traineeRoleId === null) {
      this.showToast(
        'Member or Trainee role was not found. Check the roles table.',
        'error'
      );

      return;
    }

    const formValue =
      this.traineeForm.getRawValue();

    const payload: RegisterUserRequest = {
      /*
       * Based on your current backend data,
       * this should submit Member role ID 6.
       */
      roleId: this.traineeRoleId,
      batchId: Number(
        formValue.traineeBatchId
      ),
      name: this.cleanName(
        formValue.traineeName
      ),
      phone: this.cleanPhone(
        formValue.traineePhone
      ),
      email: this.cleanEmail(
        formValue.traineeEmail
      ),
      gender: formValue.traineeGender,
      year: Number(
        formValue.traineeYear
      ),
      password: formValue.traineePassword
    };

    console.log(
      'Trainee registration payload:',
      payload
    );

    this.registerProfile(
      payload,
      'trainee'
    );
  }

  private saveFaculty(): void {
    const passwordsAreEqual =
      this.passwordsMatch(
        this.facultyForm,
        'facultyPassword',
        'facultyConfirmPassword'
      );

    if (!passwordsAreEqual) {
      return;
    }

    const formValue =
      this.facultyForm.getRawValue();

    const selectedRoleId =
      Number(formValue.facultyRoleId);

    const selectedRole =
      this.facultyRoles.find(
        (role) =>
          role.roleId === selectedRoleId
      );

    if (!selectedRole) {
      this.showToast(
        'Please select a valid faculty role.',
        'error'
      );

      return;
    }

    const selectedBatchId =
      Number(formValue.facultyBatchId);

    const selectedBatchExists =
      this.batches.some(
        (batch) =>
          batch.batchId === selectedBatchId
      );

    if (!selectedBatchExists) {
      this.showToast(
        'Please select a valid batch.',
        'error'
      );

      return;
    }

    const payload: RegisterUserRequest = {
      roleId: selectedRoleId,
      batchId: selectedBatchId,
      name: this.cleanName(
        formValue.facultyName
      ),
      phone: this.cleanPhone(
        formValue.facultyPhone
      ),
      email: this.cleanEmail(
        formValue.facultyEmail
      ),
      gender: formValue.facultyGender,
      password: formValue.facultyPassword
    };

    console.log(
      'Faculty registration payload:',
      payload
    );

    this.registerProfile(
      payload,
      'faculty'
    );
  }

  /**
   * Calls:
   *
   * POST http://localhost:8081/api/auth/register
   */
  private registerProfile(
    payload: RegisterUserRequest,
    profileType: ProfileTab
  ): void {
    this.isSaving = true;

    this.userService
      .registerUser(payload)
      .pipe(
        finalize(() => {
          this.isSaving = false;
        })
      )
      .subscribe({
        next: (response: string) => {
          const message =
            response?.trim() ||
            'No response received from the backend';

          /*
           * The backend currently returns HTTP 200
           * for both success and business errors.
           */
          if (this.isRegistrationSuccess(message)) {
            this.showToast(
              message,
              'success'
            );

            if (profileType === 'trainee') {
              this.resetTraineeForm();
            } else {
              this.resetFacultyForm();
            }

            return;
          }

          this.showToast(
            message,
            'error'
          );
        },

        error: (error: HttpErrorResponse) => {
          console.error(
            'Registration failed:',
            error
          );

          this.showToast(
            this.getBackendErrorMessage(
              error,
              `Failed to save ${profileType}`
            ),
            'error'
          );
        }
      });
  }

  private isRegistrationSuccess(
    response: string
  ): boolean {
    return (
      response
        .trim()
        .toLowerCase() ===
      'user registered successfully'
    );
  }

  private passwordsMatch(
    form: FormGroup,
    passwordControlName: string,
    confirmPasswordControlName: string
  ): boolean {
    const passwordControl =
      form.get(passwordControlName);

    const confirmPasswordControl =
      form.get(confirmPasswordControlName);

    if (
      passwordControl?.value ===
      confirmPasswordControl?.value
    ) {
      this.removeControlError(
        form,
        confirmPasswordControlName,
        'passwordMismatch'
      );

      return true;
    }

    confirmPasswordControl?.setErrors({
      ...(confirmPasswordControl.errors ?? {}),
      passwordMismatch: true
    });

    confirmPasswordControl?.markAsTouched();

    this.showToast(
      'Passwords do not match.',
      'error'
    );

    return false;
  }

  private clearPasswordMismatchError(
    form: FormGroup
  ): void {
    const controlName =
      this.activeTab === 'trainee'
        ? 'traineeConfirmPassword'
        : 'facultyConfirmPassword';

    this.removeControlError(
      form,
      controlName,
      'passwordMismatch'
    );
  }

  private removeControlError(
    form: FormGroup,
    controlName: string,
    errorName: string
  ): void {
    const control = form.get(controlName);

    if (!control?.errors?.[errorName]) {
      return;
    }

    const updatedErrors = {
      ...control.errors
    };

    delete updatedErrors[errorName];

    control.setErrors(
      Object.keys(updatedErrors).length > 0
        ? updatedErrors
        : null
    );
  }

private resetTraineeForm(): void {
  this.traineeForm.reset({
    traineeId: '',
    traineeName: '',
    traineeEmail: '',
    traineeBatchId: null,
    traineeYear: null,
    traineePhone: '',
    traineeDob: '',
    traineeGender: '',
    traineePassword: 'trainee123',
    traineeConfirmPassword: 'trainee123'
  });

  this.showTraineePassword = false;
  this.showTraineeConfirmPassword = false;
}

private resetFacultyForm(): void {
  this.facultyForm.reset({
    facultyId: '',
    facultyName: '',
    facultyEmail: '',
    facultyPhone: '',
    facultyDob: '',
    facultyGender: '',
    facultyRoleId: null,
    facultyBatchId: null,
    facultyPassword: 'faculty123',
    facultyConfirmPassword: 'faculty123'
  });

  this.showFacultyPassword = false;
  this.showFacultyConfirmPassword = false;
}

  isBulkUploadModalOpen = false;
  selectedBulkFile: File | null = null;
  parsedPreviewData: any[] = [];

  isCreateBatchModalOpen = false;
  newBatchName = '';
  isCreatingBatch = false;

  openCreateBatchModal(): void {
    this.isCreateBatchModalOpen = true;
    this.newBatchName = '';
  }

  closeCreateBatchModal(): void {
    this.isCreateBatchModalOpen = false;
    this.newBatchName = '';
  }

  submitCreateBatch(): void {
    const bName = this.newBatchName.trim();
    if (!bName) {
      this.showToast('Please enter a valid batch name.', 'error');
      return;
    }

    this.isCreatingBatch = true;

    this.userService.createBatch({ batchName: bName } as Batch).subscribe({
      next: (createdBatch) => {
        this.isCreatingBatch = false;
        this.showToast(`Batch '${bName}' created successfully!`, 'success');
        this.closeCreateBatchModal();

        // Reload master data to populate dropdowns
        this.loadMasterData();

        // Auto-select newly created batch in active form
        if (createdBatch && createdBatch.batchId) {
          if (this.activeTab === 'trainee') {
            this.traineeForm.get('traineeBatchId')?.setValue(createdBatch.batchId);
          } else {
            this.facultyForm.get('facultyBatchId')?.setValue(createdBatch.batchId);
          }
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isCreatingBatch = false;
        console.error('Failed to create batch:', err);
        this.showToast(this.getBackendErrorMessage(err, 'Failed to create batch'), 'error');
      }
    });
  }

  sampleTemplateRows = [
    {
      roleName: 'Member',
      batchName: 'Batch 01',
      name: 'Rahul Sharma',
      phone: '9876543210',
      email: 'rahul.sharma@example.com',
      gender: 'Male',
      year: '1',
      password: 'trainee123'
    },
    {
      roleName: 'Technical Faculty',
      batchName: 'Batch 01',
      name: 'Dr. Anish Kumar',
      phone: '9123456789',
      email: 'anish.kumar@example.com',
      gender: 'Male',
      year: '2026',
      password: 'faculty123'
    }
  ];

  openBulkUploadModal(): void {
    this.isBulkUploadModalOpen = true;
    this.selectedBulkFile = null;
    this.parsedPreviewData = [];
  }

  closeBulkUploadModal(): void {
    this.isBulkUploadModalOpen = false;
    this.selectedBulkFile = null;
    this.parsedPreviewData = [];
  }

  uploadExcel(): void {
    if (this.isUploading || this.isSaving) {
      return;
    }

    this.excelFileInput?.nativeElement.click();
  }

  onExcelSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!this.isXlsxFile(file)) {
      this.showToast('Only .xlsx files are supported.', 'error');
      input.value = '';
      return;
    }

    this.selectedBulkFile = file;
    this.parseExcelFile(file);
    input.value = '';
  }

  parseExcelFile(file: File): void {
    const reader = new FileReader();
    reader.onload = (e: any) => {
      try {
        const bstr = e.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data: any[] = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (data && data.length > 1) {
          this.parsedPreviewData = data.slice(1).map((row: any) => ({
            roleName: row[0] || 'Member',
            batchName: row[1] || 'Batch 01',
            name: row[2] || '',
            phone: row[3] || '',
            email: row[4] || '',
            gender: row[5] || '',
            year: row[6] || '',
            password: row[7] || 'user123'
          })).filter(r => r.name || r.email);

          this.showToast(`Parsed ${this.parsedPreviewData.length} records from Excel.`, 'info');
        } else {
          this.parsedPreviewData = [];
        }
      } catch (err) {
        console.error('Error parsing excel file:', err);
        this.parsedPreviewData = [];
      }
    };
    reader.readAsBinaryString(file);
  }

  submitBulkUpload(): void {
    if (!this.selectedBulkFile) {
      this.showToast('Please select an Excel file to upload.', 'error');
      return;
    }

    this.isUploading = true;

    this.userService
      .uploadUsersBulk(this.selectedBulkFile)
      .pipe(
        finalize(() => {
          this.isUploading = false;
        })
      )
      .subscribe({
        next: (response: string) => {
          const message = response?.trim() || 'Excel upload completed';

          if (this.isUploadSuccess(message)) {
            this.showToast(message, 'success');
            this.closeBulkUploadModal();
          } else {
            this.showToast(message || 'Excel upload failed', 'error');
          }
        },

        error: (error: HttpErrorResponse) => {
          console.error('Excel upload failed:', error);
          this.showToast(
            this.getBackendErrorMessage(error, 'Bulk upload failed'),
            'error'
          );
        }
      });
  }

  private isXlsxFile(file: File): boolean {
    return file.name
      .toLowerCase()
      .endsWith('.xlsx');
  }

  private isUploadSuccess(
    response: string
  ): boolean {
    const normalizedResponse =
      response.toLowerCase();

    return (
      normalizedResponse.includes(
        'uploaded successfully'
      ) &&
      !normalizedResponse.includes('failed')
    );
  }

  /**
   * Creates a template matching the backend column order:
   *
   * Role Name
   * Batch Name
   * Name
   * Phone
   * Email
   * Gender
   * Year
   * Password
   */
  downloadTemplate(): void {
    /*
     * The Excel backend searches roles by roleName.
     * Therefore, the template must contain "Member",
     * not the frontend display label "Trainee".
     */
    const backendTraineeRole =
      this.roles.find((role) =>
        this.isTraineeRole(role.roleName)
      );

    const backendTraineeRoleName =
      backendTraineeRole?.roleName || 'Member';

    const firstBatchName =
      this.batches[0]?.batchName || 'Batch A';

    const templateData = [
      [
        'Role Name',
        'Batch Name',
        'Name',
        'Phone',
        'Email',
        'Gender',
        'Year',
        'Password'
      ],
      [
        backendTraineeRoleName,
        firstBatchName,
        'Sample Trainee',
        '9876543210',
        'sample.trainee@example.com',
        'Male',
        1,
        'trainee123'
      ]
    ];

    const worksheet =
      XLSX.utils.aoa_to_sheet(templateData);

    worksheet['!cols'] = [
      { width: 20 },
      { width: 20 },
      { width: 25 },
      { width: 16 },
      { width: 32 },
      { width: 12 },
      { width: 10 },
      { width: 18 }
    ];

    const workbook =
      XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      'Users'
    );

    XLSX.writeFile(
      workbook,
      'user-upload-template.xlsx'
    );

    this.showToast(
      'Excel template downloaded successfully.',
      'success'
    );
  }

  getBatchName(
    batchId: number | string | null | undefined
  ): string {
    if (
      batchId === null ||
      batchId === undefined ||
      batchId === ''
    ) {
      return '-';
    }

    const numericBatchId =
      Number(batchId);

    const batch =
      this.batches.find(
        (item) =>
          item.batchId === numericBatchId
      );

    return batch?.batchName ?? '-';
  }

  getRoleName(
    roleId: number | string | null | undefined
  ): string {
    if (
      roleId === null ||
      roleId === undefined ||
      roleId === ''
    ) {
      return '-';
    }

    const numericRoleId =
      Number(roleId);

    const role =
      this.roles.find(
        (item) =>
          item.roleId === numericRoleId
      );

    return role?.roleName ?? '-';
  }

  getYearLabel(
    year: number | string | null | undefined
  ): string {
    if (
      year === null ||
      year === undefined ||
      year === ''
    ) {
      return '-';
    }

    switch (Number(year)) {
      case 1:
        return '2026';

      case 2:
        return '2025';

      case 3:
        return '3rd Year';

      case 4:
        return '4th Year';

      default:
        return '-';
    }
  }

  trackByRoleId(
    index: number,
    role: Role
  ): number {
    return role.roleId;
  }

  trackByBatchId(
    index: number,
    batch: Batch
  ): number {
    return batch.batchId;
  }

  private cleanName(value: string): string {
    return String(value ?? '')
      .trim()
      .replace(/\s+/g, ' ');
  }

  private cleanEmail(value: string): string {
    return String(value ?? '')
      .trim()
      .toLowerCase();
  }

  private cleanPhone(value: string): string {
    return String(value ?? '')
      .replace(/\D/g, '')
      .trim();
  }

  private getBackendErrorMessage(
    error: HttpErrorResponse,
    fallbackMessage: string
  ): string {
    if (typeof error.error === 'string') {
      const backendMessage =
        error.error.trim();

      if (backendMessage) {
        return backendMessage;
      }
    }

    if (
      error.error &&
      typeof error.error === 'object'
    ) {
      const errorObject =
        error.error as Record<string, unknown>;

      const possibleMessage =
        errorObject['message'] ||
        errorObject['error'] ||
        errorObject['details'];

      if (
        typeof possibleMessage === 'string' &&
        possibleMessage.trim()
      ) {
        return possibleMessage.trim();
      }

      const validationMessages =
        this.extractValidationMessages(
          errorObject
        );

      if (validationMessages) {
        return validationMessages;
      }
    }

    if (error.status === 0) {
      return 'Unable to connect to the backend. Check whether the user service is running on port 8081.';
    }

    if (error.status === 400) {
      return 'Invalid profile data. Please check all form values.';
    }

    if (error.status === 401) {
      return 'You are not authorized to perform this action.';
    }

    if (error.status === 403) {
      return 'Access to this operation is forbidden.';
    }

    if (error.status === 409) {
      return 'A user with the same email or phone number already exists.';
    }

    if (error.status >= 500) {
      return 'The backend encountered an error. Please try again.';
    }

    return fallbackMessage;
  }

  private extractValidationMessages(
    errorBody: Record<string, unknown>
  ): string {
    const errors =
      errorBody['errors'];

    if (!errors) {
      return '';
    }

    if (Array.isArray(errors)) {
      return errors
        .map((errorItem) => {
          if (typeof errorItem === 'string') {
            return errorItem;
          }

          if (
            errorItem &&
            typeof errorItem === 'object'
          ) {
            const item =
              errorItem as Record<string, unknown>;

            return String(
              item['defaultMessage'] ||
              item['message'] ||
              ''
            );
          }

          return '';
        })
        .filter(Boolean)
        .join(', ');
    }

    if (
      typeof errors === 'object' &&
      errors !== null
    ) {
      return Object.values(
        errors as Record<string, unknown>
      )
        .map((value) => String(value))
        .filter(Boolean)
        .join(', ');
    }

    return '';
  }

  private showToast(
    message: string,
    type: ToastType
  ): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }

    this.toastMessage = message;
    this.toastType = type;

    this.toastTimer = setTimeout(() => {
      this.toastMessage = '';
    }, 4000);
  }
}