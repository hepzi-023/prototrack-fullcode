import { Component, OnInit, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';

import { EnquiryManagementService } from '../../../../core/services/enquiry.service';
import { FacultyService } from '../../../../core/services/faculty.service';
import { EnquiryResponse } from '../../../../core/models/enquiry';

export interface EnquiryItem {
  id: number;
  question: string;
  sender: string;
  senderRole: string;
  stageNo: number;
  stageName: string;
  status: 'Pending' | 'Answered';
  time: string;
  response?: string;
  respondedOn?: string;
  replyText?: string;
}

export interface TeamEnquiryGroup {
  team: string;
  projectId: number;
  batch: string;
  enquiries: EnquiryItem[];
}

@Component({
  selector: 'app-enquiry-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule
  ],
  templateUrl: './enquiry-list.component.html',
  styleUrl: './enquiry-list.component.css'
})
export class EnquiryListComponent implements OnInit {

  teamGroups: TeamEnquiryGroup[] = [];
  filteredGroups: TeamEnquiryGroup[] = [];

  selectedGroup: TeamEnquiryGroup | null = null;

  selectedBatch = 'all';
  searchText = '';
  batches: string[] = [];

  loading = false;
  toastMessage = '';
  errorMessage = '';

  facultyId = Number(localStorage.getItem('userId'));

  constructor(
    @Optional() private enquiryService?: EnquiryManagementService,
    @Optional() private facultyService?: FacultyService
  ) {}

  ngOnInit(): void {
    if (!this.facultyId) {
      this.errorMessage = 'Faculty ID not found. Please login again.';
      return;
    }

    this.loadEnquiries();
  }

  loadEnquiries(): void {
    this.loading = true;
    this.errorMessage = '';

    if (!this.enquiryService) {
      this.errorMessage = 'Enquiry service not available.';
      this.loading = false;
      return;
    }

    const enquiriesObs =
      this.enquiryService.getEnquiriesByFacultyId(this.facultyId);

    const projectsObs =
      this.facultyService
        ? this.facultyService.getProjectsByFacultyId(this.facultyId)
        : null;

    forkJoin({
      enquiries: enquiriesObs,
      projects: projectsObs || [[]]
    }).subscribe({
      next: ({
        enquiries,
        projects
      }: {
        enquiries: EnquiryResponse[] | any;
        projects: any[] | any;
      }) => {

        const rawEnquiries: EnquiryResponse[] =
          Array.isArray(enquiries)
            ? enquiries
            : enquiries?.data || [];

        const rawProjects: any[] =
          Array.isArray(projects)
            ? projects
            : projects?.data || [];

        const groupMap = new Map<number, TeamEnquiryGroup>();

        rawProjects.forEach((project: any) => {
          const projectId = project.projectId;

          groupMap.set(projectId, {
            team: project.projectName || `Team PRJ-${projectId}`,
            projectId: projectId,
            batch: `Batch ${String.fromCharCode(64 + (project.batchId || 1))}`,
            enquiries: []
          });
        });

        rawEnquiries.forEach((enquiry: EnquiryResponse) => {
          let group: TeamEnquiryGroup | undefined;

          if (rawProjects.length > 0) {
            const index =
              enquiry.userId
                ? enquiry.userId % rawProjects.length
                : 0;

            const project = rawProjects[index];
            group = groupMap.get(project.projectId);
          }

          if (!group) {
            const fallbackProjectId = 1;

            if (!groupMap.has(fallbackProjectId)) {
              groupMap.set(fallbackProjectId, {
                team: `Project #${enquiry.facultyId || this.facultyId}`,
                projectId: fallbackProjectId,
                batch: 'Batch A',
                enquiries: []
              });
            }

            group = groupMap.get(fallbackProjectId);
          }

          const statusText =
            enquiry.enquiryStatus
              ? enquiry.enquiryStatus.toUpperCase()
              : '';

          const isAnswered =
            !!enquiry.facultyComment ||
            statusText === 'RESOLVED' ||
            statusText === 'ANSWERED';

          const enquiryItem: EnquiryItem = {
            id: enquiry.enquiryId,
            question:
              enquiry.userComment ||
              'Project technical query submitted by student.',
            sender: `Trainee #${enquiry.userId}`,
            senderRole:
              enquiry.userId % 2 === 1
                ? 'SPOC'
                : 'Member',
            stageNo: (enquiry.enquiryId % 5) + 1,
            stageName: `Stage ${(enquiry.enquiryId % 5) + 1} Deliverable`,
            status: isAnswered ? 'Answered' : 'Pending',
            time:
              enquiry.createdAt
                ? new Date(enquiry.createdAt).toLocaleDateString()
                : 'Recent',
            response: enquiry.facultyComment || undefined,
            respondedOn:
              enquiry.repliedAt
                ? new Date(enquiry.repliedAt).toLocaleDateString()
                : undefined,
            replyText: ''
          };

          if (group) {
            group.enquiries.push(enquiryItem);
          }
        });

        this.teamGroups = Array.from(groupMap.values());

        const batchSet = new Set<string>();

        this.teamGroups.forEach((group: TeamEnquiryGroup) => {
          batchSet.add(group.batch);
        });

        this.batches = Array.from(batchSet).sort();

        this.filterGroups();

        this.loading = false;
      },

      error: (error: any) => {
        console.error('Failed to fetch enquiries from backend:', error);
        this.errorMessage = 'Could not load enquiries from backend server.';
        this.loading = false;
      }
    });
  }

  filterGroups(): void {
    const query = this.searchText.toLowerCase().trim();

    this.filteredGroups = this.teamGroups.filter(
      (group: TeamEnquiryGroup) => {

        const matchesBatch =
          this.selectedBatch === 'all' ||
          group.batch === this.selectedBatch;

        const questionsText =
          group.enquiries
            .map((enquiry: EnquiryItem) => {
              return enquiry.question + ' ' + (enquiry.response || '');
            })
            .join(' ')
            .toLowerCase();

        const matchesQuery =
          !query ||
          group.team.toLowerCase().includes(query) ||
          group.projectId.toString().includes(query) ||
          questionsText.includes(query);

        return matchesBatch && matchesQuery;
      }
    );
  }

  openTeam(group: TeamEnquiryGroup): void {
    this.selectedGroup = group;
  }

  closeTeam(): void {
    this.selectedGroup = null;
  }

  getPendingCount(group: TeamEnquiryGroup): number {
    return group.enquiries.filter(
      (enquiry: EnquiryItem) => enquiry.status === 'Pending'
    ).length;
  }

  getAnsweredCount(group: TeamEnquiryGroup): number {
    return group.enquiries.filter(
      (enquiry: EnquiryItem) => enquiry.status === 'Answered'
    ).length;
  }

  get pendingEnquiries(): EnquiryItem[] {
    if (!this.selectedGroup) {
      return [];
    }

    return this.selectedGroup.enquiries.filter(
      (enquiry: EnquiryItem) => enquiry.status === 'Pending'
    );
  }

  get answeredEnquiries(): EnquiryItem[] {
    if (!this.selectedGroup) {
      return [];
    }

    return this.selectedGroup.enquiries.filter(
      (enquiry: EnquiryItem) => enquiry.status === 'Answered'
    );
  }

  sendReply(enquiry: EnquiryItem): void {
    if (!enquiry.replyText || !enquiry.replyText.trim()) {
      alert('Please enter a response before submitting.');
      return;
    }

    if (!this.enquiryService) {
      this.showToast('Enquiry service not available.');
      return;
    }

    const replyContent = enquiry.replyText.trim();

    this.enquiryService
      .facultyReply(enquiry.id, replyContent)
      .subscribe({
        next: (response: EnquiryResponse) => {
          enquiry.status = 'Answered';
          enquiry.response = response.facultyComment || replyContent;
          enquiry.respondedOn = 'Just now';
          enquiry.replyText = '';

          this.showToast(
            `Response submitted successfully for ${enquiry.sender}.`
          );
        },

        error: (error: any) => {
          console.error('Backend reply failed:', error);

          this.showToast(
            `Failed to submit response for ${enquiry.sender}.`
          );
        }
      });
  }

  showToast(message: string): void {
    this.toastMessage = message;

    setTimeout(() => {
      this.toastMessage = '';
    }, 3000);
  }
}