import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { ProjectService } from '../../../core/services/project.service';
import { ProjectTeamDto } from '../../../core/models/project';

interface CreateTeamMember {
  traineeId: number;
  memberRole: string;
}

interface CreateProjectPayload extends ProjectTeamDto {
  teamMembers: CreateTeamMember[];
}

@Component({
  selector: 'app-create-team',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './create-team.component.html',
  styleUrls: ['./create-team.component.css']
})
export class CreateTeamComponent implements OnInit {
  createTeamForm!: FormGroup;

  readonly maxMembers = 15;
  isSubmitting = false;

  constructor(
    private fb: FormBuilder,
    private projectService: ProjectService
  ) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  initializeForm(): void {
    this.createTeamForm = this.fb.group({
      projectName: ['', Validators.required],
      description: [''],
      teamLeaderId: ['', [Validators.required, Validators.min(1)]],
      facultyId: ['', [Validators.required, Validators.min(1)]],
      batchId: ['', [Validators.required, Validators.pattern(/^\d+$/)]],
      year: [new Date().getFullYear(), Validators.required],
      deadline: ['', Validators.required],
      teamMembers: this.fb.array([this.createMember()])
    });
  }

  createMember(): FormGroup {
    return this.fb.group({
      traineeId: ['', [Validators.required, Validators.min(1)]],
      memberRole: ['Member', Validators.required]
    });
  }

  get teamMembers(): FormArray {
    return this.createTeamForm.get('teamMembers') as FormArray;
  }

  addMember(): void {
    if (this.teamMembers.length >= this.maxMembers) {
      window.alert('Maximum 15 members allowed');
      return;
    }

    this.teamMembers.push(this.createMember());
  }

  removeMember(index: number): void {
    if (this.teamMembers.length === 1) {
      return;
    }

    this.teamMembers.removeAt(index);
  }

  resetForm(): void {
    while (this.teamMembers.length > 1) {
      this.teamMembers.removeAt(this.teamMembers.length - 1);
    }

    this.createTeamForm.reset({
      projectName: '',
      description: '',
      teamLeaderId: '',
      facultyId: '',
      batchId: '',
      year: new Date().getFullYear(),
      deadline: ''
    });

    this.teamMembers.at(0).reset({
      traineeId: '',
      memberRole: 'Member'
    });
  }

  submitForm(): void {
    if (this.createTeamForm.invalid) {
      this.createTeamForm.markAllAsTouched();
      window.alert('Please complete all required fields correctly');
      return;
    }

    const formValue = this.createTeamForm.getRawValue();

    const payload: CreateProjectPayload = {
      projectName: formValue.projectName.trim(),
      description: formValue.description?.trim() ?? '',
      teamLeaderId: Number(formValue.teamLeaderId),
      facultyId: Number(formValue.facultyId),
      batchId: Number(formValue.batchId),
      year: Number(formValue.year),
      projectStartDate: this.getCurrentDate(),
      deadline: formValue.deadline,
      projectStatus: 'Pending',
      teamMembers: formValue.teamMembers.map(
        (member: { traineeId: string | number; memberRole: string }) => ({
          traineeId: Number(member.traineeId),
          memberRole: member.memberRole
        })
      )
    };

    console.log('Sending project payload:', payload);
    this.isSubmitting = true;

    this.projectService.createProject(payload).subscribe({
      next: response => {
        this.isSubmitting = false;
        console.log('Project created successfully:', response);
        window.alert('Project and team created successfully');
        this.resetForm();
      },
      error: error => {
        this.isSubmitting = false;
        console.error('Create project status:', error.status);
        console.error('Create project response:', error.error);
        console.error('Complete project creation error:', error);

        const message =
          typeof error.error === 'string'
            ? error.error
            : error.error?.message ?? 'Failed to create project and team';

        window.alert(message);
      }
    });
  }

  uploadExcel(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files?.length) {
      return;
    }

    const file = input.files[0];
    console.log('Selected Excel File:', file);
    window.alert('Excel file selected successfully');
    input.value = '';
  }

  downloadTemplate(): void {
    console.log('Download Template Clicked');
  }

  private getCurrentDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}
