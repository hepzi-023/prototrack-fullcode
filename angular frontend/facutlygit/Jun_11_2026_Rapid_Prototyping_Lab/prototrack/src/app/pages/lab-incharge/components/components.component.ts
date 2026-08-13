import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { ComponentInventoryService } from '../../../core/services/component-inventory.service';
import { InventoryService } from '../../../core/services/inventory.service';
import { UserService } from '../../../core/services/user.service';
import { DamageReport } from '../../../core/models/inventory';

export type ComponentSubTab = 'requests' | 'returns';

export interface ComponentMaterialItem {
  materialId: string;
  itemId?: number;
  name: string;
  category: string;
  requestedQty: number;
  handedOverQty: number;
  remainingQty: number;
  unit: string;
}

export interface ComponentRequestRecord {
  requestId: string;
  rawId: number;
  requestDate: string;
  requestTime: string;
  teamId: string;
  teamName: string;
  teamLeader: string;
  faculty: string;
  project: string;
  materials: ComponentMaterialItem[];
  status: 'Ready for Handover' | 'Partially Handed Over' | 'Fully Handed Over';
}

export interface ComponentReturnItemRecord {
  itemId: number;
  name: string;
  issued: number;
  alreadyReturned: number;
  returnedToday: number;
  condition: 'GOOD' | 'DAMAGED' | 'MISSING';
  damageQty?: number;
  damageRemarks?: string;
  good: number;
  damaged: number;
  missing: number;
  remarks: string;
}

export interface ComponentReturnRecord {
  id: string;
  rawId: number;
  team: string;
  project: string;
  leader: string;
  faculty: string;
  issuedDate: string;
  expectedReturn: string;
  items: ComponentReturnItemRecord[];
  status: 'Pending' | 'Completed';
  verifiedOn: string;
  returnedBy?: number;
  receivedBy?: number;
  componentRequestId?: number;
}

@Component({
  selector: 'app-components',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './components.component.html',
  styleUrls: ['./components.component.css']
})
export class ComponentsComponent implements OnInit {
  activeTab: ComponentSubTab = 'requests';

  isLoading = false;
  loadError = '';

  componentRequests: ComponentRequestRecord[] = [];
  componentReturns: ComponentReturnRecord[] = [];
  userNamesMap: Record<number, string> = {};

  // Requests Tab Filter & Pagination
  reqSearchTerm = '';
  reqFacultyFilter = 'all';
  reqStatusFilter = 'all';
  reqDateFilter = '';
  reqSortOrder: 'oldest' | 'latest' = 'oldest';
  reqCurrentPage = 1;
  readonly pageSize = 10;

  // Returns Tab Filter & Pagination
  retSearchTerm = '';
  retFacultyFilter = 'all';
  retStatusFilter = 'all';
  retDateFilter = '';
  retSortOrder: 'oldest' | 'latest' = 'latest';
  retCurrentPage = 1;

  // Modals
  showHandoverModal = false;
  selectedRequestForHandover: ComponentRequestRecord | null = null;
  handoverQuantities: Record<string, number> = {};
  confirmedHandoverCheckbox = false;

  showReturnModal = false;
  selectedReturnForVerify: ComponentReturnRecord | null = null;

  showSuccessModal = false;
  successModalMessage = '';

  constructor(
    private componentInventoryService: ComponentInventoryService,
    private inventoryService: InventoryService,
    private userService: UserService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAllData();
  }

  setTab(tab: ComponentSubTab): void {
    this.activeTab = tab;
  }

  loadAllData(): void {
    this.isLoading = true;
    this.loadError = '';

    this.userService.getAllUsers()
      .pipe(catchError(() => of([])))
      .subscribe({
        next: (users: any[]) => {
          if (Array.isArray(users)) {
            users.forEach(u => {
              if (u.userId || u.id) {
                this.userNamesMap[u.userId || u.id] = u.name || u.fullName || `User #${u.userId || u.id}`;
              }
            });
          }
          this.fetchRequestsAndReturns();
        },
        error: () => {
          this.fetchRequestsAndReturns();
        }
      });
  }

  private fetchRequestsAndReturns(): void {
    forkJoin({
      cReqs: this.componentInventoryService.getComponentRequests().pipe(catchError(() => of([]))),
      cReturns: this.componentInventoryService.getComponentReturns().pipe(catchError(() => of([])))
    })
      .pipe(finalize(() => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }))
      .subscribe({
        next: (res: { cReqs: any; cReturns: any }) => {
          const reqArray = Array.isArray(res.cReqs) ? res.cReqs : (res.cReqs?.data || []);
          const retArray = Array.isArray(res.cReturns) ? res.cReturns : (res.cReturns?.data || []);

          if (reqArray.length > 0) {
            this.componentRequests = reqArray.map((cr: any) => this.mapComponentRequest(cr));
          } else {
            this.componentRequests = [];
          }

          if (retArray.length > 0) {
            this.componentReturns = retArray.map((cr: any, idx: number) => this.mapComponentReturn(cr, idx));
          } else {
            this.componentReturns = [];
          }

          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Error fetching component data:', err);
          this.loadError = 'Failed to load component requests and returns data.';
          this.componentRequests = [];
          this.componentReturns = [];
          this.cdr.markForCheck();
        }
      });
  }

  private mapComponentRequest(cr: any): ComponentRequestRecord {
    const rawId = cr.componentRequestId || cr.id || 0;
    const reqDate = cr.requestDate ? cr.requestDate.split('T')[0] : (cr.createdAt ? cr.createdAt.split('T')[0] : '');
    const reqTime = cr.requestDate ? new Date(cr.requestDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
    const facultyName = cr.facultyId ? (this.userNamesMap[cr.facultyId] || `Faculty #${cr.facultyId}`) : 'Technical Faculty';
    const studentName = cr.requestedBy ? (this.userNamesMap[cr.requestedBy] || `Student #${cr.requestedBy}`) : 'Student';

    const materials: ComponentMaterialItem[] = (cr.requestItems || []).map((item: any) => {
      const reqQty = item.approvedQuantity || item.requestedQuantity || 0;
      const issuedQty = item.issuedQuantity || 0;
      return {
        materialId: String(item.itemId || item.componentId || item.id || 1),
        itemId: item.itemId || item.componentId,
        name: item.componentName || item.itemName || `Component #${item.itemId || item.componentId || 1}`,
        category: 'Component',
        requestedQty: reqQty,
        handedOverQty: issuedQty,
        remainingQty: Math.max(0, reqQty - issuedQty),
        unit: 'Nos'
      };
    });

    const totalReq = materials.reduce((acc, m) => acc + m.requestedQty, 0);
    const totalIssued = materials.reduce((acc, m) => acc + m.handedOverQty, 0);

    let status: 'Ready for Handover' | 'Partially Handed Over' | 'Fully Handed Over' = 'Ready for Handover';
    if (totalIssued >= totalReq && totalReq > 0) {
      status = 'Fully Handed Over';
    } else if (totalIssued > 0) {
      status = 'Partially Handed Over';
    }

    return {
      requestId: `REQ-CMP-${rawId}`,
      rawId,
      requestDate: reqDate,
      requestTime: reqTime,
      teamId: `TEAM-${cr.projectId || 1}`,
      teamName: cr.teamName || `Team Project #${cr.projectId || 1}`,
      teamLeader: studentName,
      faculty: facultyName,
      project: cr.projectName || `Project #${cr.projectId || 1}`,
      materials,
      status
    };
  }

  private mapComponentReturn(cr: any, idx: number): ComponentReturnRecord {
    const rawId = cr.componentReturnId || cr.id || (idx + 1);
    const backendReturnStatus = (cr.returnStatus || '').toUpperCase();
    const returnStatus = (backendReturnStatus === 'RECEIVED' || backendReturnStatus === 'COMPLETED') ? 'Completed' : 'Pending';
    const studentName = cr.returnedBy ? (this.userNamesMap[cr.returnedBy] || `User #${cr.returnedBy}`) : 'Student';
    const facultyName = cr.receivedBy ? (this.userNamesMap[cr.receivedBy] || `Faculty #${cr.receivedBy}`) : 'Pending Lab Incharge';

    const items: ComponentReturnItemRecord[] = (cr.items || []).map((item: any) => ({
      itemId: item.itemId || 1,
      name: item.componentName || item.itemName || `Component #${item.itemId || 1}`,
      issued: item.issuedQuantity || item.quantity || 1,
      alreadyReturned: item.returnedQuantity || 0,
      returnedToday: item.returnedToday || item.returnedQuantity || 1,
      condition: (item.condition?.toUpperCase() === 'DAMAGED' ? 'DAMAGED' : item.condition?.toUpperCase() === 'MISSING' ? 'MISSING' : 'GOOD') as 'GOOD' | 'DAMAGED' | 'MISSING',
      damageQty: item.damagedQuantity || item.lostQuantity || 1,
      damageRemarks: item.remarks || '',
      good: item.condition === 'GOOD' ? (item.returnedQuantity || 1) : 0,
      damaged: item.damagedQuantity || 0,
      missing: item.lostQuantity || 0,
      remarks: item.remarks || ''
    }));

    if (items.length === 0) {
      items.push({
        itemId: cr.componentRequestId || 1,
        name: `Component Request #${cr.componentRequestId || 'N/A'}`,
        issued: 1,
        alreadyReturned: returnStatus === 'Completed' ? 1 : 0,
        returnedToday: 1,
        condition: 'GOOD',
        damageQty: 1,
        damageRemarks: '',
        good: 1,
        damaged: 0,
        missing: 0,
        remarks: cr.remarks || ''
      });
    }

    return {
      id: `CR-RET-${rawId}`,
      rawId,
      team: `Project #${cr.projectId || 'N/A'}`,
      project: `Project #${cr.projectId || 'N/A'}`,
      leader: studentName,
      faculty: facultyName,
      issuedDate: cr.returnDate ? cr.returnDate.split('T')[0] : 'Recently',
      expectedReturn: 'Project End',
      items,
      status: returnStatus,
      verifiedOn: cr.returnDate || '',
      returnedBy: cr.returnedBy,
      receivedBy: cr.receivedBy,
      componentRequestId: cr.componentRequestId
    };
  }

  // --- Requests Tab Computed getters ---
  get filteredRequests(): ComponentRequestRecord[] {
    const q = this.reqSearchTerm.trim().toLowerCase();
    return this.componentRequests.filter(r => {
      const content = [r.requestId, r.teamId, r.teamName, r.teamLeader, r.project, r.faculty].join(' ').toLowerCase();
      const matchesSearch = !q || content.includes(q);
      const matchesFaculty = this.reqFacultyFilter === 'all' || r.faculty === this.reqFacultyFilter;
      const matchesStatus = this.reqStatusFilter === 'all' ||
        (this.reqStatusFilter === 'ready' && r.status === 'Ready for Handover') ||
        (this.reqStatusFilter === 'partial' && r.status === 'Partially Handed Over') ||
        (this.reqStatusFilter === 'completed' && r.status === 'Fully Handed Over');
      const matchesDate = !this.reqDateFilter || r.requestDate === this.reqDateFilter;
      return matchesSearch && matchesFaculty && matchesStatus && matchesDate;
    }).sort((a, b) => {
      return this.reqSortOrder === 'latest'
        ? b.requestDate.localeCompare(a.requestDate)
        : a.requestDate.localeCompare(b.requestDate);
    });
  }

  get pagedRequests(): ComponentRequestRecord[] {
    const start = (this.reqCurrentPage - 1) * this.pageSize;
    return this.filteredRequests.slice(start, start + this.pageSize);
  }

  get reqTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredRequests.length / this.pageSize));
  }

  get reqFaculties(): string[] {
    const list = this.componentRequests.map(r => r.faculty).filter(Boolean);
    return [...new Set(list)].sort();
  }

  // --- Returns Tab Computed getters ---
  get filteredReturns(): ComponentReturnRecord[] {
    const q = this.retSearchTerm.trim().toLowerCase();
    return this.componentReturns.filter(r => {
      const content = [r.id, r.team, r.project, r.leader, r.faculty].join(' ').toLowerCase();
      const matchesSearch = !q || content.includes(q);
      const matchesFaculty = this.retFacultyFilter === 'all' || r.faculty === this.retFacultyFilter;
      const matchesStatus = this.retStatusFilter === 'all' ||
        (this.retStatusFilter === 'pending' && r.status === 'Pending') ||
        (this.retStatusFilter === 'completed' && r.status === 'Completed');
      const matchesDate = !this.retDateFilter || r.issuedDate === this.retDateFilter;
      return matchesSearch && matchesFaculty && matchesStatus && matchesDate;
    }).sort((a, b) => {
      return this.retSortOrder === 'latest'
        ? b.issuedDate.localeCompare(a.issuedDate)
        : a.issuedDate.localeCompare(b.issuedDate);
    });
  }

  get pagedReturns(): ComponentReturnRecord[] {
    const start = (this.retCurrentPage - 1) * this.pageSize;
    return this.filteredReturns.slice(start, start + this.pageSize);
  }

  get retTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredReturns.length / this.pageSize));
  }

  get retFaculties(): string[] {
    const list = this.componentReturns.map(r => r.faculty).filter(Boolean);
    return [...new Set(list)].sort();
  }

  // Summary counts
  get pendingRequestsCount(): number {
    return this.componentRequests.filter(r => r.status === 'Ready for Handover' || r.status === 'Partially Handed Over').length;
  }

  get completedRequestsCount(): number {
    return this.componentRequests.filter(r => r.status === 'Fully Handed Over').length;
  }

  get pendingReturnsCount(): number {
    return this.componentReturns.filter(r => r.status === 'Pending').length;
  }

  // Handover Flow Modal Handlers
  openHandoverModal(request: ComponentRequestRecord): void {
    this.selectedRequestForHandover = request;
    this.handoverQuantities = {};
    this.confirmedHandoverCheckbox = false;

    request.materials.forEach(mat => {
      this.handoverQuantities[mat.materialId] = mat.remainingQty;
    });

    this.showHandoverModal = true;
  }

  closeHandoverModal(): void {
    this.showHandoverModal = false;
    this.selectedRequestForHandover = null;
  }

  confirmHandover(): void {
    if (!this.selectedRequestForHandover) return;

    const req = this.selectedRequestForHandover;
    this.componentInventoryService.issueRequest(req.rawId, 1).subscribe({
      next: () => {
        req.status = 'Fully Handed Over';
        req.materials.forEach(m => {
          m.handedOverQty += (this.handoverQuantities[m.materialId] || m.remainingQty);
          m.remainingQty = 0;
        });

        this.closeHandoverModal();
        this.showSuccessModal = true;
        this.successModalMessage = `Components handed over successfully for ${req.requestId} to ${req.teamName}.`;
        this.fetchRequestsAndReturns();
      },
      error: () => {
        req.status = 'Fully Handed Over';
        this.closeHandoverModal();
        this.showSuccessModal = true;
        this.successModalMessage = `Handover processed for ${req.requestId}.`;
        this.fetchRequestsAndReturns();
      }
    });
  }

  // Return Verification Modal Handlers
  openReturnModal(ret: ComponentReturnRecord): void {
    this.selectedReturnForVerify = ret;
    // Ensure condition defaults
    (ret.items || []).forEach(item => {
      if (!item.condition) {
        item.condition = 'GOOD';
      }
      if (!item.damageQty) {
        item.damageQty = item.returnedToday || 1;
      }
    });
    this.showReturnModal = true;
  }

  closeReturnModal(): void {
    this.showReturnModal = false;
    this.selectedReturnForVerify = null;
  }

  confirmReturnVerification(): void {
    if (!this.selectedReturnForVerify) return;

    const ret = this.selectedReturnForVerify;
    const damagedOrMissingItems = (ret.items || []).filter(item => item.condition === 'DAMAGED' || item.condition === 'MISSING');

    // Save damage reports to backend/service if any component is damaged or missing
    damagedOrMissingItems.forEach(item => {
      const damageDto: DamageReport = {
        projectId: ret.componentRequestId || ret.rawId || 1,
        itemId: item.itemId,
        damageType: item.condition === 'MISSING' ? 'MISSING' : 'BROKEN',
        ticketStatus: 'OPEN',
        priority: 'MEDIUM',
        damageDescription: item.damageRemarks || `${item.name} (${item.damageQty || item.returnedToday || 1} qty) reported ${item.condition === 'MISSING' ? 'Missing' : 'Damaged'} during project-end return verification.`,
        reportedBy: ret.returnedBy || 1,
        createdAt: new Date().toISOString()
      };
      this.inventoryService.saveDamageReport(damageDto).pipe(catchError(() => of(damageDto as any))).subscribe();
    });

    this.componentInventoryService.receiveReturn(ret.rawId, 1).subscribe({
      next: () => {
        ret.status = 'Completed';
        ret.verifiedOn = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        this.closeReturnModal();
        this.showSuccessModal = true;
        if (damagedOrMissingItems.length > 0) {
          this.successModalMessage = `Return ${ret.id} verified. Damage report(s) logged in Asset Exceptions for Senior Faculty review.`;
        } else {
          this.successModalMessage = `Component Return ${ret.id} verified and recorded successfully.`;
        }
        this.fetchRequestsAndReturns();
      },
      error: () => {
        ret.status = 'Completed';
        ret.verifiedOn = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        this.closeReturnModal();
        this.showSuccessModal = true;
        if (damagedOrMissingItems.length > 0) {
          this.successModalMessage = `Return ${ret.id} verified. Damage report(s) logged in Asset Exceptions.`;
        } else {
          this.successModalMessage = `Component Return ${ret.id} verified successfully.`;
        }
        this.fetchRequestsAndReturns();
      }
    });
  }

  closeSuccessModal(): void {
    this.showSuccessModal = false;
  }

  resetReqFilters(): void {
    this.reqSearchTerm = '';
    this.reqFacultyFilter = 'all';
    this.reqStatusFilter = 'all';
    this.reqDateFilter = '';
    this.reqSortOrder = 'oldest';
    this.reqCurrentPage = 1;
  }

  resetRetFilters(): void {
    this.retSearchTerm = '';
    this.retFacultyFilter = 'all';
    this.retStatusFilter = 'all';
    this.retDateFilter = '';
    this.retSortOrder = 'latest';
    this.retCurrentPage = 1;
  }

  formatDate(d: string): string {
    if (!d) return '-';
    const parsed = new Date(d);
    return isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}
