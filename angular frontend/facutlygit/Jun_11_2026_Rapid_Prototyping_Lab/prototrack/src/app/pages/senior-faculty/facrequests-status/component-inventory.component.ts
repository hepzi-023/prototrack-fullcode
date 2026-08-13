import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { ComponentInventoryService } from '../../../core/services/component-inventory.service';
import { InventoryService } from '../../../core/services/inventory.service';
import { UserService } from '../../../core/services/user.service';
import { ProjectService } from '../../../core/services/project.service';

import { ComponentRequestResponseDto } from '../../../core/models/component-inventory';
import { Inventory } from '../../../core/models/inventory';
import { Batch } from '../../../core/models/user';
import { ProjectTeamDto } from '../../../core/models/project';

export interface ComponentItemModel {
  requestItemId?: number;
  itemId: number;
  name: string;
  quantity: number;
  status: string;
  selected?: boolean;
}

export interface TeamComponentRequest {
  id: string;
  numericId: number;
  team: string;
  projectId: number;
  facultyId: number;
  facultyName: string;
  batchId: number;
  batchName: string;
  purpose: string;
  status: string;
  requestedOn: string;
  deadline: string;
  rejectionComment?: string;
  components: ComponentItemModel[];
}

export interface AssignedTeamModel {
  projectId: number;
  projectName: string;
  description: string;
  teamLeaderName: string;
  memberNames: string[];
  batchId: number;
  batchName: string;
  status: string;
  deadline: string;
  requests: TeamComponentRequest[];
  pendingRequestsCount: number;
}

export interface FacultyCardModel {
  userId: number;
  name: string;
  email: string;
  assignedTeams: AssignedTeamModel[];
  pendingRequestsCount: number;
  totalRequestsCount: number;
}

@Component({
  selector: 'app-component-requests',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './component-inventory.component.html',
  styleUrl: './component-inventory.component.css'
})
export class ComponentRequestsComponent implements OnInit {

  // Views: 'faculty-list' | 'faculty-detail'
  activeView: 'faculty-list' | 'faculty-detail' = 'faculty-list';

  // Filters
  selectedBatch: string = 'all';
  selectedFaculty: FacultyCardModel | null = null;
  selectedStatus = 'all';
  searchText = '';

  // Master Data
  batchesList: Batch[] = [];
  facultiesList: FacultyCardModel[] = [];
  filteredFaculties: FacultyCardModel[] = [];
  projectsList: ProjectTeamDto[] = [];
  rawRequests: ComponentRequestResponseDto[] = [];
  inventoryMap = new Map<number, string>();

  // Requests
  requests: TeamComponentRequest[] = [];

  // Modal
  selectedRequest: TeamComponentRequest | null = null;
  selectAll = false;
  feedbackText = '';
  toastMessage = '';
  loading = false;
  errorMessage = '';

  loggedInUserId = Number(localStorage.getItem('userId')) || 0;

  constructor(
    private componentInventoryService: ComponentInventoryService,
    private inventoryService: InventoryService,
    private userService: UserService,
    private projectService: ProjectService
  ) {}

  ngOnInit(): void {
    this.loadAllData();
  }

  loadAllData(): void {
    this.loading = true;
    this.errorMessage = '';

    forkJoin({
      batches: this.userService.getAllBatches().pipe(catchError(() => of([]))),
      users: this.userService.getAllUsers().pipe(catchError(() => of([]))),
      projects: this.projectService.getAllProjects().pipe(catchError(() => of([]))),
      teamMembers: this.projectService.getAllTeamMembers().pipe(catchError(() => of([]))),
      inventory: this.inventoryService.getAllInventory().pipe(catchError(() => of([]))),
      requests: this.componentInventoryService.getComponentRequests().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ batches, users, projects, teamMembers, inventory, requests }) => {
        this.batchesList = batches;
        this.projectsList = projects;
        this.rawRequests = requests;

        // 1. Build Inventory Map
        this.inventoryMap.clear();
        (inventory || []).forEach(inv => {
          if (inv.itemId) {
            this.inventoryMap.set(inv.itemId, inv.itemName);
          }
        });

        // 2. Build User Map
        const userMap = new Map<number, string>();
        users.forEach((u: any) => {
          const uId = u.userId ?? u.id;
          const name = u.name ?? u.fullName ?? u.username;
          if (uId) userMap.set(uId, name);
        });

        // 3. Build Batch Map
        const batchMap = new Map<number, string>();
        batches.forEach(b => batchMap.set(b.batchId, b.batchName));

        // 4. Map Team Members by Project ID
        const projectMembersMap = new Map<number, string[]>();
        (teamMembers || []).forEach((tm: any) => {
          const pId = tm.projectId;
          if (pId != null) {
            const uId = tm.traineeId ?? tm.userId;
            const mName = userMap.get(uId) || (uId ? `Student-${uId}` : 'N/A');

            if (!projectMembersMap.has(pId)) {
              projectMembersMap.set(pId, []);
            }
            projectMembersMap.get(pId)?.push(mName);
          }
        });

        // 5. Map Requests
        this.requests = (requests || []).map(req => {
          const proj = projects.find(p => p.projectId != null && p.projectId === req.projectId);
          const fId = req.facultyId || proj?.facultyId || 0;
          const fName = userMap.get(fId) || (fId ? `Faculty-${fId}` : 'Unassigned');

          const bId = proj?.batchId || 0;
          const bName = batchMap.get(bId) || (bId ? `Batch ${bId}` : 'Batch 01');

          return {
            id: `CRQ-${req.componentRequestId}`,
            numericId: req.componentRequestId,
            team: proj?.projectName || `Team (PRJ-${req.projectId})`,
            projectId: req.projectId,
            facultyId: fId,
            facultyName: fName,
            batchId: bId,
            batchName: bName,
            purpose: req.remarks || 'Hardware Prototyping Module',
            status: this.normalizeStatus(req.approvalStatus),
            requestedOn: req.requestDate ? new Date(req.requestDate).toLocaleDateString() : 'N/A',
            deadline: req.createdAt ? new Date(req.createdAt).toLocaleDateString() : 'N/A',
            rejectionComment: req.remarks || '',
            components: (req.requestItems || []).map(item => ({
              requestItemId: item.requestItemId,
              itemId: item.itemId,
              name: this.inventoryMap.get(item.itemId) || `Component #${item.itemId}`,
              quantity: item.requestedQuantity,
              status: this.normalizeStatus(item.itemStatus || req.approvalStatus),
              selected: false
            }))
          };
        });

        const techFaculties = (users || []).filter((u: any) => {
          const rName = (u.roleName || u.role?.roleName || '').toUpperCase();
          const rId = u.roleId || u.role?.roleId;
          return rId === 2 || rName.includes('FACULTY');
        });

        this.facultiesList = techFaculties.map((f: any) => {
          const fId = f.userId ?? f.id;
          const fProjects = projects.filter(p => p.facultyId === fId);

          const assignedTeams: AssignedTeamModel[] = fProjects.map(p => {
            const pId = p.projectId ?? 0;
            const tLeaderId = p.teamLeaderId ?? 0;
            const bId = p.batchId ?? 0;
            const teamLeaderName = userMap.get(tLeaderId) || (tLeaderId ? `Leader-${tLeaderId}` : 'N/A');
            const memberNames = projectMembersMap.get(pId) || [];
            const teamReqs = this.requests.filter(r => r.projectId === pId);
            const pendingCount = teamReqs.filter(r => r.status.toLowerCase() === 'pending').length;

            return {
              projectId: pId,
              projectName: p.projectName || 'Unnamed Project',
              description: p.description || 'Hardware development project',
              teamLeaderName,
              memberNames,
              batchId: bId,
              batchName: batchMap.get(bId) || `Batch ${bId || 1}`,
              status: p.projectStatus || 'Ongoing',
              deadline: p.deadline ? String(p.deadline).split('T')[0] : 'N/A',
              requests: teamReqs,
              pendingRequestsCount: pendingCount
            };
          });

          const facultyRequests = this.requests.filter(r => r.facultyId === fId);
          const pendingCount = facultyRequests.filter(r => r.status.toLowerCase() === 'pending').length;

          return {
            userId: fId,
            name: f.name ?? f.fullName ?? `Faculty-${fId}`,
            email: f.email ?? 'faculty@prototrack.edu',
            assignedTeams,
            pendingRequestsCount: pendingCount,
            totalRequestsCount: facultyRequests.length
          };
        });

        this.applyBatchFilter();
        this.loading = false;
      },
      error: err => {
        console.error('Error loading component approval data:', err);
        this.errorMessage = 'Failed to load component requests from backend.';
        this.loading = false;
      }
    });
  }

  onBatchChange(): void {
    this.applyBatchFilter();
  }

  applyBatchFilter(): void {
    if (this.selectedBatch === 'all') {
      this.filteredFaculties = [...this.facultiesList];
    } else {
      const batchIdNum = Number(this.selectedBatch);
      this.filteredFaculties = this.facultiesList.filter(f =>
        f.assignedTeams.some(t => t.batchId === batchIdNum)
      );
    }
  }

  openFacultyDetail(faculty: FacultyCardModel): void {
    this.selectedFaculty = faculty;
    this.activeView = 'faculty-detail';
    this.selectedStatus = 'all';
    this.searchText = '';
  }

  backToFacultyList(): void {
    this.activeView = 'faculty-list';
    this.selectedFaculty = null;
  }

  applyFilters(): void {
    // Template binding helper for search & status inputs
  }

  getFilteredTeamsForSelectedFaculty(): AssignedTeamModel[] {
    if (!this.selectedFaculty) return [];

    let teams = this.selectedFaculty.assignedTeams;

    // Filter by Batch if specific batch selected
    if (this.selectedBatch !== 'all') {
      const batchIdNum = Number(this.selectedBatch);
      teams = teams.filter(t => t.batchId === batchIdNum);
    }

    // Filter by Status if specific status selected
    if (this.selectedStatus !== 'all') {
      const st = this.selectedStatus.toLowerCase();
      teams = teams.filter(t => t.requests.some(r => r.status.toLowerCase() === st));
    }

    // Filter by Search Text
    if (this.searchText.trim()) {
      const q = this.searchText.toLowerCase().trim();
      teams = teams.filter(t =>
        t.projectName.toLowerCase().includes(q) ||
        t.teamLeaderName.toLowerCase().includes(q) ||
        t.memberNames.some(m => m.toLowerCase().includes(q)) ||
        t.requests.some(r => r.id.toLowerCase().includes(q) || r.purpose.toLowerCase().includes(q))
      );
    }

    return teams;
  }

  get totalRequests(): number {
    return this.requests.length;
  }

  get pendingRequests(): number {
    return this.requests.filter(r => r.status.toLowerCase() === 'pending').length;
  }

  get approvedRequests(): number {
    return this.requests.filter(r => r.status.toLowerCase() === 'approved').length;
  }

  get rejectedRequests(): number {
    return this.requests.filter(r => r.status.toLowerCase() === 'rejected').length;
  }

  openRequestModal(req: TeamComponentRequest): void {
    this.selectedRequest = req;
    this.selectAll = false;
    this.feedbackText = req.rejectionComment || '';

    req.components.forEach(component => {
      component.selected = false;
    });
  }

  closeRequestModal(): void {
    this.selectedRequest = null;
    this.selectAll = false;
    this.feedbackText = '';
  }

  toggleSelectAll(): void {
    if (!this.selectedRequest) return;

    this.selectedRequest.components.forEach(component => {
      if (component.status.toLowerCase() === 'pending') {
        component.selected = this.selectAll;
      }
    });
  }

  bulkAction(action: 'Approved' | 'Rejected' | 'SendBack'): void {
    if (!this.selectedRequest) return;

    const actingFacultyId = this.selectedRequest.facultyId || this.loggedInUserId;

    if (action === 'SendBack') {
      if (!this.feedbackText.trim()) {
        alert('Please enter feedback note for students.');
        return;
      }

      this.selectedRequest.status = 'Pending';
      this.selectedRequest.rejectionComment = this.feedbackText;

      this.showToast('Request sent back to students with feedback.');
      this.closeRequestModal();
      return;
    }

    if (action === 'Rejected' && !this.feedbackText.trim()) {
      alert('Please enter a rejection reason.');
      return;
    }

    if (action === 'Approved') {
      this.componentInventoryService.approveRequest(this.selectedRequest.numericId, actingFacultyId).subscribe({
        next: () => {
          this.showToast(`Request ${this.selectedRequest?.id} approved on behalf of ${this.selectedRequest?.facultyName}. Sent to Lab In-Charge.`);
          this.closeRequestModal();
          this.loadAllData();
        },
        error: err => {
          console.error('Approval failed:', err);
          this.showToast('Unable to approve request.');
        }
      });
      return;
    }

    if (action === 'Rejected') {
      this.componentInventoryService.rejectRequest(this.selectedRequest.numericId, actingFacultyId, this.feedbackText).subscribe({
        next: () => {
          this.showToast(`Request ${this.selectedRequest?.id} rejected on behalf of ${this.selectedRequest?.facultyName}.`);
          this.closeRequestModal();
          this.loadAllData();
        },
        error: err => {
          console.error('Rejection failed:', err);
          this.showToast('Unable to reject request.');
        }
      });
    }
  }

  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s === 'approved') return 'status-pill status-approved';
    if (s === 'pending') return 'status-pill status-review';
    if (s === 'rejected') return 'status-pill status-rejected';
    if (s === 'issued') return 'status-pill status-issued';
    return 'status-pill status-draft';
  }

  private normalizeStatus(status?: string | null): string {
    const s = (status || 'Pending').toLowerCase();
    if (s === 'approved') return 'Approved';
    if (s === 'rejected') return 'Rejected';
    if (s === 'issued') return 'Issued';
    return 'Pending';
  }

  showToast(message: string): void {
    this.toastMessage = message;
    setTimeout(() => {
      this.toastMessage = '';
    }, 3000);
  }
}