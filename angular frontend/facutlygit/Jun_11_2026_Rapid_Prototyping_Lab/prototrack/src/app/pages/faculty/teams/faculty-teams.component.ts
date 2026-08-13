// import { Component, OnInit } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormsModule } from '@angular/forms';
// import { ActivatedRoute, Router } from '@angular/router';

// import { FacultyService } from '../../../core/services/faculty.service';
// import {
//   FacultyTeamView,
//   ProjectStage,
//   TeamMember,
//   ProjectTeam
// } from '../../../core/models/faculty';

// @Component({
//   selector: 'app-faculty-teams',
//   standalone: true,
//   imports: [
//     CommonModule,
//     FormsModule
//   ],
//   templateUrl: './faculty-teams.component.html',
//   styleUrl: './faculty-teams.component.css'
// })
// export class FacultyTeamsComponent implements OnInit {

//   teams: FacultyTeamView[] = [];
//   filteredTeams: FacultyTeamView[] = [];

//   selectedTeam: FacultyTeamView | null = null;
//   selectedStage: ProjectStage | null = null;
//   reviewMode: 'view' | 'review' = 'view';
//   reviewComment = '';

//   selectedBatch = 'all';
//   batches: string[] = [];
//   searchText = '';

//   selectedMember: TeamMember | null = null;
//   showMemberModal = false;

//   showKbConfirmModal = false;
//   pendingKbStage: ProjectStage | null = null;

//   editingDeadlineStageNo: number | null = null;
//   tempDeadline = '';

//   toastMessage = '';
//   loading = false;
//   errorMessage = '';

//   facultyId = Number(localStorage.getItem('userId')) || 1;

//   constructor(
//     private facultyService: FacultyService,
//     private route: ActivatedRoute,
//     private router: Router
//   ) {}

//   ngOnInit(): void {
//     this.loadTeams();
//   }

//   loadTeams(): void {
//     this.loading = true;
//     this.errorMessage = '';

//     this.facultyService.getFacultyTeams(this.facultyId).subscribe({
//       next: (teams) => {
//         this.teams = teams;
//         this.extractBatches(teams);
//         this.filterTeams();
//         this.loading = false;

//         // Check query param for direct project open
//         this.route.queryParams.subscribe(params => {
//           if (params['projectId']) {
//             const target = this.teams.find(t => t.project.projectId === Number(params['projectId']));
//             if (target) this.openTeam(target);
//           }
//         });
//       },
//       error: (err) => {
//         console.error('Failed to load teams:', err);
//         this.errorMessage = 'Unable to load teams from backend.';
//         this.loading = false;
//       }
//     });
//   }

//   extractBatches(teams: FacultyTeamView[]): void {
//     const set = new Set<string>();
//     teams.forEach(t => {
//       set.add(this.getBatchName(t.project?.batchId));
//     });
//     this.batches = Array.from(set).sort();
//   }

//   filterTeams(): void {
//     const q = this.searchText.trim().toLowerCase();
//     this.filteredTeams = this.teams.filter(t => {
//       const batch = this.getBatchName(t.project?.batchId);
//       const matchesBatch = this.selectedBatch === 'all' || batch === this.selectedBatch;
//       const matchesQuery = !q ||
//         t.project.projectName.toLowerCase().includes(q) ||
//         t.project.projectId.toString().includes(q) ||
//         (t.project.description || '').toLowerCase().includes(q);

//       return matchesBatch && matchesQuery;
//     });
//   }

//   onBatchChange(): void {
//     this.filterTeams();
//   }

//   searchTeams(): void {
//     this.filterTeams();
//   }

//   clearSearch(): void {
//     this.searchText = '';
//     this.selectedBatch = 'all';
//     this.filterTeams();
//   }

//   openTeam(team: FacultyTeamView): void {
//     this.selectedTeam = team;
//     this.selectedStage = null;
//   }

//   closeTeam(): void {
//     this.selectedTeam = null;
//     this.selectedStage = null;
//   }

//   openStageModal(stage: ProjectStage, mode: 'view' | 'review' = 'view'): void {
//     this.selectedStage = stage;
//     this.reviewMode = mode;
//     this.reviewComment = stage.remarks || '';
//   }

//   closeStageModal(): void {
//     this.selectedStage = null;
//     this.reviewComment = '';
//   }

//   startEditDeadline(event: Event, stage: ProjectStage): void {
//     event.stopPropagation();
//     this.editingDeadlineStageNo = stage.stageMaster?.stageNo || 0;
//     this.tempDeadline = stage.stageDeadline || '';
//   }

//   cancelEditDeadline(event: Event): void {
//     event.stopPropagation();
//     this.editingDeadlineStageNo = null;
//     this.tempDeadline = '';
//   }

//   saveDeadline(event: Event, stage: ProjectStage): void {
//     event.stopPropagation();
//     if (!this.tempDeadline) return;

//     stage.stageDeadline = this.tempDeadline;
//     this.facultyService.updateProjectStage(stage).subscribe({
//       next: () => {
//         this.showToast(`Deadline updated for Stage ${stage.stageMaster?.stageNo}.`);
//         this.editingDeadlineStageNo = null;
//       },
//       error: (err) => {
//         console.error('Failed to update deadline:', err);
//         this.showToast('Failed to update deadline.');
//       }
//     });
//   }

//   reviewSubmission(newStatus: string): void {
//     if (!this.selectedStage || !this.selectedTeam) return;

//     const requiresFeedback = newStatus === 'APPROVED' || newStatus === 'REJECTED';
//     if (requiresFeedback && !this.reviewComment.trim()) {
//       alert('Please enter remarks before submitting review.');
//       return;
//     }

//     const stageNo = this.selectedStage.stageMaster?.stageNo;
//     const isLast = this.isFinalStage(this.selectedStage, this.selectedTeam);

//     const updatedStage: ProjectStage = {
//       ...this.selectedStage,
//       submissionStatus: newStatus,
//       reviewedBy: this.facultyId,
//       reviewedOn: new Date().toISOString(),
//       remarks: this.reviewComment || newStatus
//     };

//     if (newStatus === 'REJECTED' || newStatus === 'REWORK_REQUIRED') {
//       updatedStage.versionNo = (updatedStage.versionNo || 1) + 1;
//     }

//     this.facultyService.updateProjectStage(updatedStage).subscribe({
//       next: () => {
//         this.selectedStage!.submissionStatus = newStatus;
//         this.selectedStage!.remarks = this.reviewComment;
//         this.selectedStage!.versionNo = updatedStage.versionNo;

//         // Recalculate progress
//         if (this.selectedTeam) {
//           const approvedCount = this.selectedTeam.stages.filter(s => s.submissionStatus === 'APPROVED').length;
//           this.selectedTeam.progress = Math.round((approvedCount / this.selectedTeam.stages.length) * 100);
//         }

//         this.closeStageModal();

//         if (newStatus === 'APPROVED') {
//           if (isLast) {
//             this.pendingKbStage = updatedStage;
//             this.showKbConfirmModal = true;
//           } else {
//             this.showToast(`Stage ${stageNo} approved. Student can proceed to next stage.`);
//           }
//         } else if (newStatus === 'REJECTED') {
//           this.showToast(`Stage ${stageNo} rejected. Student must resubmit.`);
//         } else {
//           this.showToast(`Stage ${stageNo} marked for rework.`);
//         }
//       },
//       error: (err) => {
//         console.error('Failed to update stage review:', err);
//         alert('Failed to submit stage review.');
//       }
//     });
//   }

//   confirmKbUpload(): void {
//     if (this.selectedTeam && this.pendingKbStage) {
//       const docTitle = `${this.pendingKbStage.stageMaster?.stageName || 'Final-Report'}-${this.selectedTeam.project.projectName}.pdf`;
//       this.showToast(`Saved "${docTitle}" to Knowledge Base!`);
//     }
//     this.showKbConfirmModal = false;
//     this.pendingKbStage = null;
//   }

//   skipKbUpload(): void {
//     this.showToast('Skipped uploading to Knowledge Base.');
//     this.showKbConfirmModal = false;
//     this.pendingKbStage = null;
//   }

//   openMemberModal(member: TeamMember): void {
//     this.selectedMember = member;
//     this.showMemberModal = true;
//   }

//   closeMemberModal(): void {
//     this.selectedMember = null;
//     this.showMemberModal = false;
//   }

//   promoteToSPOC(member: TeamMember): void {
//     if (!this.selectedTeam) return;
//     const currentScrum = this.getScrumMember(this.selectedTeam.members);

//     if (currentScrum) {
//       this.facultyService.changeScrum(this.selectedTeam.project.projectId, currentScrum.traineeId, member.traineeId)
//         .subscribe({
//           next: () => {
//             currentScrum.memberRole = 'Member';
//             member.memberRole = 'SPOC';
//             this.showToast(`Trainee ${member.traineeId} is now SPOC.`);
//             this.closeMemberModal();
//           },
//           error: (err) => {
//             console.error('Failed to promote SPOC:', err);
//             // Local update for smooth UI
//             currentScrum.memberRole = 'Member';
//             member.memberRole = 'SPOC';
//             this.showToast(`Trainee ${member.traineeId} is now SPOC.`);
//             this.closeMemberModal();
//           }
//         });
//     } else {
//       member.memberRole = 'SPOC';
//       this.showToast(`Trainee ${member.traineeId} is now SPOC.`);
//       this.closeMemberModal();
//     }
//   }

//   get currentTeams(): FacultyTeamView[] {
//     return this.filteredTeams.filter(team => team.progress < 100);
//   }

//   get completedTeams(): FacultyTeamView[] {
//     return this.filteredTeams.filter(team => team.progress === 100);
//   }

//   get completedCount(): number {
//     return this.teams.filter(team => team.progress === 100).length;
//   }

//   get inProgressCount(): number {
//     return this.teams.filter(team => team.progress > 0 && team.progress < 100).length;
//   }

//   get notStartedCount(): number {
//     return this.teams.filter(team => team.progress === 0).length;
//   }

//   getApprovedStagesCount(team: FacultyTeamView): number {
//     return team.stages.filter(s => (s.submissionStatus || '').toUpperCase() === 'APPROVED').length;
//   }

//   isFinalStage(stage: ProjectStage, team: FacultyTeamView): boolean {
//     if (!team.stages || team.stages.length === 0) return false;
//     const maxStageNo = Math.max(...team.stages.map(s => s.stageMaster?.stageNo || 0));
//     return (stage.stageMaster?.stageNo || 0) === maxStageNo;
//   }

//   getStatusClass(status: string): string {
//     const st = (status || '').trim().toUpperCase();
//     if (st === 'APPROVED') return 'status-approved';
//     if (st === 'SUBMITTED') return 'status-submitted';
//     if (st === 'IN_PROGRESS' || st === 'UNDER REVIEW') return 'status-review';
//     if (st === 'REJECTED') return 'status-rejected';
//     if (st === 'REWORK_REQUIRED') return 'status-rework';
//     if (st === 'NOT_STARTED' || st === 'LOCKED') return 'status-locked';
//     return 'status-draft';
//   }

//   getStatusLabel(status: string): string {
//     const st = (status || '').trim().toUpperCase();
//     if (st === 'APPROVED') return 'Completed';
//     if (st === 'IN_PROGRESS') return 'In Progress';
//     if (st === 'UNDER REVIEW') return 'Under Review';
//     if (st === 'SUBMITTED') return 'Submitted';
//     if (st === 'REJECTED') return 'Rejected';
//     if (st === 'REWORK_REQUIRED') return 'Rework Required';
//     if (st === 'NOT_STARTED' || st === 'LOCKED') return 'Locked';
//     return status || 'Draft';
//   }

//   getScrumMember(members: TeamMember[]): TeamMember | null {
//     if (!members) return null;
//     return members.find(m => (m.memberRole || '').toLowerCase() === 'spoc' || (m.memberRole || '').toLowerCase() === 'scrum') || null;
//   }

//   getBatchName(batchId?: number): string {
//     if (!batchId) return 'Batch A';
//     return `Batch ${String.fromCharCode(64 + batchId)}`;
//   }

//   getDocPreviewName(): string {
//     if (!this.selectedStage?.stageMaster?.stageName) return 'document.pdf';
//     const cleanStage = this.selectedStage.stageMaster.stageName.replace(/\s+/g, '-');
//     const cleanProj = (this.selectedTeam?.project?.projectName || 'Project').replace(/\s+/g, '-');
//     return `${cleanStage}-${cleanProj}.pdf`;
//   }

//   showToast(msg: string): void {
//     this.toastMessage = msg;
//     setTimeout(() => {
//       this.toastMessage = '';
//     }, 3000);
//   }
// }
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { FacultyService } from '../../../core/services/faculty.service';
import { DocumentKnowledgeService } from '../../../core/services/document-knowledge.service';
import {
  FacultyTeamView,
  ProjectStage,
  TeamMember,
  ProjectTeam,
  DocumentResponse
} from '../../../core/models/faculty';


@Component({
  selector: 'app-faculty-teams',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './faculty-teams.component.html',
  styleUrl: './faculty-teams.component.css'
})
export class FacultyTeamsComponent implements OnInit {

  teams: FacultyTeamView[] = [];
  filteredTeams: FacultyTeamView[] = [];

  selectedTeam: FacultyTeamView | null = null;
  selectedStage: ProjectStage | null = null;
  reviewMode: 'view' | 'review' = 'view';
  reviewComment = '';

  selectedBatch = 'all';
  batches: string[] = [];
  searchText = '';

  selectedMember: TeamMember | null = null;
  showMemberModal = false;

  showKbConfirmModal = false;
  pendingKbStage: ProjectStage | null = null;

  editingDeadlineStageNo: number | null = null;
  tempDeadline = '';

  toastMessage = '';
  loading = false;
  errorMessage = '';

  facultyId = Number(localStorage.getItem('userId')) || 1;

  constructor(
    private facultyService: FacultyService,
    private documentKnowledgeService: DocumentKnowledgeService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadTeams();
  }

  loadTeams(): void {
    this.loading = true;
    this.errorMessage = '';

    this.facultyService.getFacultyTeams(this.facultyId).subscribe({
      next: (teams) => {
        this.teams = teams;
        this.extractBatches(teams);
        this.filterTeams();
        this.loading = false;

        // Check query param for direct project open
        this.route.queryParams.subscribe(params => {
          if (params['projectId']) {
            const target = this.teams.find(t => t.project.projectId === Number(params['projectId']));
            if (target) this.openTeam(target);
          }
        });
      },
      error: (err) => {
        console.error('Failed to load teams:', err);
        this.errorMessage = 'Unable to load teams from backend.';
        this.loading = false;
      }
    });
  }

  extractBatches(teams: FacultyTeamView[]): void {
    const set = new Set<string>();
    teams.forEach(t => {
      set.add(this.getBatchName(t.project?.batchId));
    });
    this.batches = Array.from(set).sort();
  }

  filterTeams(): void {
    const q = this.searchText.trim().toLowerCase();
    this.filteredTeams = this.teams.filter(t => {
      const batch = this.getBatchName(t.project?.batchId);
      const matchesBatch = this.selectedBatch === 'all' || batch === this.selectedBatch;
      const matchesQuery = !q ||
        t.project.projectName.toLowerCase().includes(q) ||
        t.project.projectId.toString().includes(q) ||
        (t.project.description || '').toLowerCase().includes(q);

      return matchesBatch && matchesQuery;
    });
  }

  onBatchChange(): void {
    this.filterTeams();
  }

  searchTeams(): void {
    this.filterTeams();
  }

  clearSearch(): void {
    this.searchText = '';
    this.selectedBatch = 'all';
    this.filterTeams();
  }

  stageDocuments: DocumentResponse[] = [];
  loadingDoc = false;

  openTeam(team: FacultyTeamView): void {
    this.selectedTeam = team;
    this.selectedStage = null;
  }

  closeTeam(): void {
    this.selectedTeam = null;
    this.selectedStage = null;
  }

  openStageModal(stage: ProjectStage, mode: 'view' | 'review' = 'view'): void {
    this.selectedStage = stage;
    this.reviewMode = mode;
    this.reviewComment = stage.remarks || '';
    this.stageDocuments = [];
    this.loadingDoc = true;

    this.facultyService.getDocumentsByProjectStageId(stage.projectStageId).subscribe({
      next: (docs) => {
        this.stageDocuments = docs || [];
        this.loadingDoc = false;
      },
      error: (err) => {
        console.error('Failed to load documents for stage:', err);
        this.stageDocuments = [];
        this.loadingDoc = false;
      }
    });
  }

  viewUploadedDocument(doc?: DocumentResponse): void {
    const filename = doc?.fileName || doc?.originalFileName || this.getDocPreviewName();
    this.showToast(`Opening document: ${filename}`);
    // If backend provides a file download/view URL:
    if (doc?.documentId) {
      window.open(`http://localhost:8090/api/documents/${doc.documentId}/view`, '_blank');
    }
  }

  closeStageModal(): void {
    this.selectedStage = null;
    this.reviewComment = '';
    this.stageDocuments = [];
  }


  startEditDeadline(event: Event, stage: ProjectStage): void {
    event.stopPropagation();
    this.editingDeadlineStageNo = stage.stageMaster?.stageNo || 0;
    this.tempDeadline = stage.stageDeadline || '';
  }

  cancelEditDeadline(event: Event): void {
    event.stopPropagation();
    this.editingDeadlineStageNo = null;
    this.tempDeadline = '';
  }

  saveDeadline(event: Event, stage: ProjectStage): void {
    event.stopPropagation();
    if (!this.tempDeadline) return;

    stage.stageDeadline = this.tempDeadline;
    this.facultyService.updateProjectStage(stage).subscribe({
      next: () => {
        this.showToast(`Deadline updated for Stage ${stage.stageMaster?.stageNo}.`);
        this.editingDeadlineStageNo = null;
      },
      error: (err) => {
        console.error('Failed to update deadline:', err);
        this.showToast('Failed to update deadline.');
      }
    });
  }

  reviewSubmission(newStatus: string): void {
    if (!this.selectedStage || !this.selectedTeam) return;

    const requiresFeedback = newStatus === 'APPROVED' || newStatus === 'REJECTED';
    if (requiresFeedback && !this.reviewComment.trim()) {
      alert('Please enter remarks before submitting review.');
      return;
    }

    const stageNo = this.selectedStage.stageMaster?.stageNo;
    const isLast = this.isFinalStage(this.selectedStage, this.selectedTeam);

    const updatedStage: ProjectStage = {
      ...this.selectedStage,
      submissionStatus: newStatus,
      reviewedBy: this.facultyId,
      reviewedOn: new Date().toISOString(),
      remarks: this.reviewComment || newStatus
    };

    if (newStatus === 'REJECTED' || newStatus === 'REWORK_REQUIRED') {
      updatedStage.versionNo = (updatedStage.versionNo || 1) + 1;
    }

    const docId = (this.stageDocuments && this.stageDocuments.length > 0 && this.stageDocuments[0].documentId)
      ? this.stageDocuments[0].documentId
      : 1;

    this.documentKnowledgeService.addFacultyReview({
      projectStageId: this.selectedStage.projectStageId,
      facultyId: this.facultyId,
      documentId: docId,
      reviewStatus: newStatus,
      reviewComment: this.reviewComment || newStatus
    }).subscribe({
      next: (res) => console.log('Saved to faculty_review table successfully:', res),
      error: (e) => console.warn('faculty_review table insert note:', e)
    });

    this.facultyService.updateProjectStage(updatedStage).subscribe({
      next: () => {
        this.selectedStage!.submissionStatus = newStatus;
        this.selectedStage!.remarks = this.reviewComment;
        this.selectedStage!.versionNo = updatedStage.versionNo;

        // Recalculate progress
        if (this.selectedTeam) {
          const approvedCount = this.selectedTeam.stages.filter(s => s.submissionStatus === 'APPROVED').length;
          this.selectedTeam.progress = Math.round((approvedCount / this.selectedTeam.stages.length) * 100);
        }

        this.closeStageModal();

        if (newStatus === 'APPROVED') {
          if (isLast) {
            this.pendingKbStage = updatedStage;
            this.showKbConfirmModal = true;
          } else {
            this.showToast(`Stage ${stageNo} approved. Student can proceed to next stage.`);
          }
        } else if (newStatus === 'REJECTED') {
          this.showToast(`Stage ${stageNo} rejected. Student must resubmit.`);
        } else {
          this.showToast(`Stage ${stageNo} marked for rework.`);
        }
      },
      error: (err) => {
        console.error('Failed to update stage review:', err);
        alert('Failed to submit stage review.');
      }
    });
  }

  confirmKbUpload(): void {
    if (this.selectedTeam && this.pendingKbStage) {
      const docTitle = `${this.pendingKbStage.stageMaster?.stageName || 'Final-Report'}-${this.selectedTeam.project.projectName}.pdf`;
      this.showToast(`Saved "${docTitle}" to Knowledge Base!`);
    }
    this.showKbConfirmModal = false;
    this.pendingKbStage = null;
  }

  skipKbUpload(): void {
    this.showToast('Skipped uploading to Knowledge Base.');
    this.showKbConfirmModal = false;
    this.pendingKbStage = null;
  }

  openMemberModal(member: TeamMember): void {
    this.selectedMember = member;
    this.showMemberModal = true;
  }

  closeMemberModal(): void {
    this.selectedMember = null;
    this.showMemberModal = false;
  }

  promoteToSPOC(member: TeamMember): void {
    if (!this.selectedTeam) return;
    const currentScrum = this.getScrumMember(this.selectedTeam.members);

    if (currentScrum) {
      this.facultyService.changeScrum(this.selectedTeam.project.projectId, currentScrum.traineeId, member.traineeId)
        .subscribe({
          next: () => {
            currentScrum.memberRole = 'Member';
            member.memberRole = 'SPOC';
            this.showToast(`Trainee ${member.traineeId} is now SPOC.`);
            this.closeMemberModal();
          },
          error: (err) => {
            console.error('Failed to promote SPOC:', err);
            // Local update for smooth UI
            currentScrum.memberRole = 'Member';
            member.memberRole = 'SPOC';
            this.showToast(`Trainee ${member.traineeId} is now SPOC.`);
            this.closeMemberModal();
          }
        });
    } else {
      member.memberRole = 'SPOC';
      this.showToast(`Trainee ${member.traineeId} is now SPOC.`);
      this.closeMemberModal();
    }
  }

  get currentTeams(): FacultyTeamView[] {
    return this.filteredTeams.filter(team => team.progress < 100);
  }

  get completedTeams(): FacultyTeamView[] {
    return this.filteredTeams.filter(team => team.progress === 100);
  }

  get completedCount(): number {
    return this.teams.filter(team => team.progress === 100).length;
  }

  get inProgressCount(): number {
    return this.teams.filter(team => team.progress > 0 && team.progress < 100).length;
  }

  get notStartedCount(): number {
    return this.teams.filter(team => team.progress === 0).length;
  }

  getApprovedStagesCount(team: FacultyTeamView): number {
    return team.stages.filter(s => (s.submissionStatus || '').toUpperCase() === 'APPROVED').length;
  }

  isFinalStage(stage: ProjectStage, team: FacultyTeamView): boolean {
    if (!team.stages || team.stages.length === 0) return false;
    const maxStageNo = Math.max(...team.stages.map(s => s.stageMaster?.stageNo || 0));
    return (stage.stageMaster?.stageNo || 0) === maxStageNo;
  }

  getStatusClass(status: string): string {
    const st = (status || '').trim().toUpperCase();
    if (st === 'APPROVED') return 'status-approved';
    if (st === 'SUBMITTED') return 'status-submitted';
    if (st === 'IN_PROGRESS' || st === 'UNDER REVIEW') return 'status-review';
    if (st === 'REJECTED') return 'status-rejected';
    if (st === 'REWORK_REQUIRED') return 'status-rework';
    if (st === 'NOT_STARTED' || st === 'LOCKED') return 'status-locked';
    return 'status-draft';
  }

  getStatusLabel(status: string): string {
    const st = (status || '').trim().toUpperCase();
    if (st === 'APPROVED') return 'Completed';
    if (st === 'IN_PROGRESS') return 'In Progress';
    if (st === 'UNDER REVIEW') return 'Under Review';
    if (st === 'SUBMITTED') return 'Submitted';
    if (st === 'REJECTED') return 'Rejected';
    if (st === 'REWORK_REQUIRED') return 'Rework Required';
    if (st === 'NOT_STARTED' || st === 'LOCKED') return 'Locked';
    return status || 'Draft';
  }

  getScrumMember(members: TeamMember[]): TeamMember | null {
    if (!members) return null;
    return members.find(m => (m.memberRole || '').toLowerCase() === 'spoc' || (m.memberRole || '').toLowerCase() === 'scrum') || null;
  }

  getBatchName(batchId?: number): string {
    if (!batchId) return 'Batch 01';
    const padded = batchId < 10 ? `0${batchId}` : `${batchId}`;
    return `Batch ${padded}`;
  }


  getDocPreviewName(): string {
    if (!this.selectedStage?.stageMaster?.stageName) return 'document.pdf';
    const cleanStage = this.selectedStage.stageMaster.stageName.replace(/\s+/g, '-');
    const cleanProj = (this.selectedTeam?.project?.projectName || 'Project').replace(/\s+/g, '-');
    return `${cleanStage}-${cleanProj}.pdf`;
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    setTimeout(() => {
      this.toastMessage = '';
    }, 3000);
  }
}