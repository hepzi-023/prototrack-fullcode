import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';

import { ComponentInventoryService } from '../../../core/services/component-inventory.service';
import { ToolInventoryService } from '../../../core/services/tool-inventory.service';
import { InventoryService } from '../../../core/services/inventory.service';
import { UserService } from '../../../core/services/user.service';
import { ProjectService } from '../../../core/services/project.service';

import { Batch } from '../../../core/models/user';
import { ProjectTeamDto } from '../../../core/models/project';

export type RequestType = 'tool' | 'component';
export type RequestStatus = 'Ready for Handover' | 'Partially Handed Over' | 'Fully Handed Over';

export interface RequestMaterial {
  materialId: string;
  itemId: number;
  name: string;
  category: string;
  requestedQty: number;
  handedOverQty: number;
  remainingQty: number;
  unit: string;
  availableStock: number;
}

export interface HandoverLog {
  handoverNumber: number;
  timestamp: string;
  handedOverBy: string;
  materials: Array<{ materialId: string; name: string; qty: number }>;
}

export interface MaterialRequest {
  requestId: string;
  numericId: number;
  requestDate: string;
  requestTime?: string;
  teamId: string;
  teamName: string;
  teamLeader: string;
  faculty: string;
  project: string;
  batchId: number;
  batchName: string;
  materials: RequestMaterial[];
  handoverHistory?: HandoverLog[];
}

export interface RequestCounts {
  pending: number;
  partial: number;
  completed: number;
}

type MainView = 'dashboard' | 'queue';
type DialogView =
  | 'none'
  | 'verification'
  | 'confirmation'
  | 'history'
  | 'success';

@Component({
  selector: 'app-requests-status',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './requests-status.component.html',
  styleUrl: './requests-status.component.css'
})
export class RequestsStatusComponent implements OnInit {
  view: MainView = 'dashboard';
  dialog: DialogView = 'none';
  activeType: RequestType = 'tool';

  toolRequests: MaterialRequest[] = [];
  componentRequests: MaterialRequest[] = [];
  selectedRequest: MaterialRequest | null = null;

  quantities: Record<string, number> = {};
  confirmedPhysicalHandover = false;

  // Filters
  selectedBatch: string = 'all';
  searchTerm = '';
  facultyFilter = 'all';
  statusFilter = 'all';
  dateFilter = '';
  sortOrder: 'oldest' | 'latest' = 'oldest';

  batchesList: Batch[] = [];

  currentPage = 1;
  readonly pageSize = 10;
  todayHandedOverItems = 0;

  isLoading = false;
  loadError = '';

  loggedInUserId = Number(localStorage.getItem('userId')) || 0;

  constructor(
    private componentInventoryService: ComponentInventoryService,
    private toolInventoryService: ToolInventoryService,
    private inventoryService: InventoryService,
    private userService: UserService,
    private projectService: ProjectService
  ) {}

  ngOnInit(): void {
    this.loadRequests();
  }

  loadRequests(): void {
    this.isLoading = true;
    this.loadError = '';

    forkJoin({
      batches: this.userService.getAllBatches().pipe(catchError(() => of([]))),
      users: this.userService.getAllUsers().pipe(catchError(() => of([]))),
      projects: this.projectService.getAllProjects().pipe(catchError(() => of([]))),
      inventory: this.inventoryService.getAllInventory().pipe(catchError(() => of([]))),
      cReqs: this.componentInventoryService.getComponentRequests().pipe(catchError(() => of([]))),
      tReqs: this.toolInventoryService.getToolRequests().pipe(catchError(() => of([])))
    })
    .pipe(finalize(() => this.isLoading = false))
    .subscribe({
      next: ({ batches, users, projects, inventory, cReqs, tReqs }) => {
        this.batchesList = batches;

        // 1. Build User Map
        const userMap = new Map<number, string>();
        users.forEach((u: any) => {
          const uId = u.userId ?? u.id;
          const name = u.name ?? u.fullName ?? u.username;
          if (uId) userMap.set(uId, name);
        });

        // 2. Build Batch Map
        const batchMap = new Map<number, string>();
        batches.forEach(b => batchMap.set(b.batchId, b.batchName));

        // 3. Build Inventory Maps (Name & Stock)
        const inventoryNameMap = new Map<number, string>();
        const inventoryStockMap = new Map<number, number>();
        (inventory || []).forEach(inv => {
          if (inv.itemId) {
            inventoryNameMap.set(inv.itemId, inv.itemName);
            inventoryStockMap.set(inv.itemId, inv.availableQuantity ?? inv.totalQuantity ?? 10);
          }
        });

        // 4. Build Project Map
        const projectMap = new Map<number, ProjectTeamDto>();
        projects.forEach(p => {
          if (p.projectId) projectMap.set(p.projectId, p);
        });

        // 5. Map Component Requests
        if (Array.isArray(cReqs) && cReqs.length > 0) {
          this.componentRequests = cReqs.map((cr: any, idx: number) => {
            const proj = projectMap.get(cr.projectId);
            const teamName = proj?.projectName || `Project #${cr.projectId}`;
            const leaderName = userMap.get(proj?.teamLeaderId || cr.requestedBy) || `Student #${cr.requestedBy || 'N/A'}`;
            const facName = userMap.get(cr.facultyId || proj?.facultyId) || (cr.facultyId ? `Faculty #${cr.facultyId}` : 'Unassigned');

            const bId = proj?.batchId || 0;
            const bName = batchMap.get(bId) || (bId ? `Batch ${bId}` : 'Batch 01');

            const materials: RequestMaterial[] = (cr.requestItems || []).map((item: any, itemIdx: number) => {
              const itemId = item.itemId || itemIdx + 1;
              const itemName = inventoryNameMap.get(itemId) || `Component #${itemId}`;
              const stock = inventoryStockMap.get(itemId) ?? 15;
              const isIssued = cr.approvalStatus === 'ISSUED' || item.itemStatus === 'ISSUED';
              const reqQty = item.requestedQuantity || 1;

              return {
                materialId: `MAT-CMP-${cr.componentRequestId}-${itemId}`,
                itemId,
                name: itemName,
                category: 'Component',
                requestedQty: reqQty,
                handedOverQty: isIssued ? reqQty : 0,
                remainingQty: isIssued ? 0 : reqQty,
                unit: 'nos',
                availableStock: stock
              };
            });

            if (materials.length === 0) {
              materials.push({
                materialId: `MAT-CMP-${cr.componentRequestId}`,
                itemId: cr.componentRequestId,
                name: `Hardware Module #${cr.componentRequestId}`,
                category: 'Component',
                requestedQty: 1,
                handedOverQty: cr.approvalStatus === 'ISSUED' ? 1 : 0,
                remainingQty: cr.approvalStatus === 'ISSUED' ? 0 : 1,
                unit: 'nos',
                availableStock: 10
              });
            }

            return {
              requestId: `CRQ-${cr.componentRequestId}`,
              numericId: cr.componentRequestId,
              requestDate: cr.requestDate ? new Date(cr.requestDate).toISOString().split('T')[0] : '2026-08-01',
              requestTime: cr.requestDate ? new Date(cr.requestDate).toLocaleTimeString() : '10:00 AM',
              teamId: `PRJ-${cr.projectId}`,
              teamName,
              teamLeader: leaderName,
              faculty: facName,
              project: proj?.description || `Prototyping Module (${bName})`,
              batchId: bId,
              batchName: bName,
              materials,
              handoverHistory: []
            };
          });
        }

        // 6. Map Tool Requests
        if (Array.isArray(tReqs) && tReqs.length > 0) {
          this.toolRequests = tReqs.map((tr: any, idx: number) => {
            const proj = projectMap.get(tr.projectId);
            const teamName = proj?.projectName || `Project #${tr.projectId}`;
            const leaderName = userMap.get(proj?.teamLeaderId || tr.requestedBy) || `Student #${tr.requestedBy || 'N/A'}`;
            const facName = userMap.get(tr.facultyId || proj?.facultyId) || (tr.facultyId ? `Faculty #${tr.facultyId}` : 'Unassigned');

            const bId = proj?.batchId || 0;
            const bName = batchMap.get(bId) || (bId ? `Batch ${bId}` : 'Batch 01');

            const materials: RequestMaterial[] = (tr.requestItems || tr.items || []).map((item: any, itemIdx: number) => {
              const itemId = item.itemId || itemIdx + 1;
              const itemName = inventoryNameMap.get(itemId) || `Tool #${itemId}`;
              const stock = inventoryStockMap.get(itemId) ?? 20;
              const isIssued = tr.approvalStatus === 'ISSUED' || item.itemStatus === 'ISSUED';
              const reqQty = item.requestedQuantity || item.quantity || 1;

              return {
                materialId: `MAT-TOL-${tr.toolRequestId}-${itemId}`,
                itemId,
                name: itemName,
                category: 'Tool',
                requestedQty: reqQty,
                handedOverQty: isIssued ? reqQty : 0,
                remainingQty: isIssued ? 0 : reqQty,
                unit: 'nos',
                availableStock: stock
              };
            });

            if (materials.length === 0) {
              materials.push({
                materialId: `MAT-TOL-${tr.toolRequestId}`,
                itemId: tr.toolRequestId,
                name: `Equipment Tool #${tr.toolRequestId}`,
                category: 'Tool',
                requestedQty: 1,
                handedOverQty: tr.approvalStatus === 'ISSUED' ? 1 : 0,
                remainingQty: tr.approvalStatus === 'ISSUED' ? 0 : 1,
                unit: 'nos',
                availableStock: 15
              });
            }

            return {
              requestId: `TRQ-${tr.toolRequestId}`,
              numericId: tr.toolRequestId,
              requestDate: tr.requestDate ? new Date(tr.requestDate).toISOString().split('T')[0] : '2026-08-01',
              requestTime: tr.requestDate ? new Date(tr.requestDate).toLocaleTimeString() : '10:30 AM',
              teamId: `PRJ-${tr.projectId}`,
              teamName,
              teamLeader: leaderName,
              faculty: facName,
              project: proj?.description || `Equipment Requisition (${bName})`,
              batchId: bId,
              batchName: bName,
              materials,
              handoverHistory: []
            };
          });
        }
      },
      error: (err) => {
        console.error('Error loading lab requests:', err);
        this.loadError = 'Failed to load hardware & tool requests from backend.';
      }
    });
  }

  onBatchChange(): void {
    this.currentPage = 1;
  }

  get activeRequests(): MaterialRequest[] {
    return this.activeType === 'tool'
      ? this.toolRequests
      : this.componentRequests;
  }

  get toolCounts(): RequestCounts {
    return this.counts(this.toolRequests);
  }

  get componentCounts(): RequestCounts {
    return this.counts(this.componentRequests);
  }

  get faculties(): string[] {
    const names = [
      ...this.toolRequests,
      ...this.componentRequests
    ]
      .map((request) => request.faculty)
      .filter(Boolean);

    return [...new Set(names)].sort();
  }

  get toolSummary(): number {
    return this.toolCounts.pending + this.toolCounts.partial;
  }

  get componentSummary(): number {
    return this.componentCounts.pending + this.componentCounts.partial;
  }

  get awaitingItems(): number {
    return [
      ...this.toolRequests,
      ...this.componentRequests
    ].reduce(
      (requestTotal: number, request: MaterialRequest) =>
        requestTotal +
        request.materials.reduce(
          (materialTotal: number, material: RequestMaterial) =>
            materialTotal + material.remainingQty,
          0
        ),
      0
    );
  }

  get filteredRequests(): MaterialRequest[] {
    const query = this.searchTerm.trim().toLowerCase();

    return this.activeRequests
      .filter((request: MaterialRequest) => {
        // Batch filter
        const matchesBatch =
          this.selectedBatch === 'all' ||
          request.batchId === Number(this.selectedBatch) ||
          request.batchName === this.selectedBatch;

        const searchableContent = [
          request.requestId,
          request.teamId,
          request.teamName,
          request.teamLeader,
          request.project,
          request.faculty
        ]
          .join(' ')
          .toLowerCase();

        const requestStatus = this.status(request);

        const matchesSearch =
          !query || searchableContent.includes(query);

        const matchesFaculty =
          this.facultyFilter === 'all' ||
          request.faculty === this.facultyFilter;

        const matchesStatus =
          this.statusFilter === 'all' ||
          this.statusKey(requestStatus) === this.statusFilter;

        const matchesDate =
          !this.dateFilter ||
          request.requestDate === this.dateFilter;

        return (
          matchesBatch &&
          matchesSearch &&
          matchesFaculty &&
          matchesStatus &&
          matchesDate
        );
      })
      .sort((first: MaterialRequest, second: MaterialRequest) => {
        if (this.sortOrder === 'latest') {
          return second.requestDate.localeCompare(first.requestDate);
        }

        return first.requestDate.localeCompare(second.requestDate);
      });
  }

  get totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.filteredRequests.length / this.pageSize)
    );
  }

  get pagedRequests(): MaterialRequest[] {
    const startIndex = (this.currentPage - 1) * this.pageSize;

    return this.filteredRequests.slice(
      startIndex,
      startIndex + this.pageSize
    );
  }

  get pageStart(): number {
    if (this.filteredRequests.length === 0) {
      return 0;
    }

    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get pageEnd(): number {
    return Math.min(
      this.currentPage * this.pageSize,
      this.filteredRequests.length
    );
  }

  get pages(): number[] {
    const visiblePageCount = Math.min(5, this.totalPages);
    const maximumStartPage = Math.max(
      1,
      this.totalPages - visiblePageCount + 1
    );
    const startPage = Math.max(
      1,
      Math.min(this.currentPage - 2, maximumStartPage)
    );

    return Array.from(
      { length: visiblePageCount },
      (_, index) => startPage + index
    );
  }

  openQueue(type: RequestType): void {
    this.activeType = type;
    this.resetFilters();
    this.view = 'queue';
  }

  backToDashboard(): void {
    this.view = 'dashboard';
  }

  resetFilters(): void {
    this.selectedBatch = 'all';
    this.searchTerm = '';
    this.facultyFilter = 'all';
    this.statusFilter = 'all';
    this.dateFilter = '';
    this.sortOrder = 'oldest';
    this.currentPage = 1;
  }

  filtersChanged(): void {
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    this.currentPage = Math.min(
      Math.max(page, 1),
      this.totalPages
    );
  }

  status(request: MaterialRequest): RequestStatus {
    const totalHandedOver = request.materials.reduce(
      (total: number, material: RequestMaterial) => total + material.handedOverQty,
      0
    );

    const totalRemaining = request.materials.reduce(
      (total: number, material: RequestMaterial) => total + material.remainingQty,
      0
    );

    if (totalHandedOver === 0) {
      return 'Ready for Handover';
    }

    if (totalRemaining === 0) {
      return 'Fully Handed Over';
    }

    return 'Partially Handed Over';
  }

  statusKey(
    status: RequestStatus
  ): 'ready' | 'partial' | 'completed' {
    if (status === 'Ready for Handover') {
      return 'ready';
    }

    if (status === 'Partially Handed Over') {
      return 'partial';
    }

    return 'completed';
  }

  statusLabel(request: MaterialRequest): string {
    const currentStatus = this.status(request);

    if (currentStatus === 'Ready for Handover') {
      return 'Awaiting Handover';
    }

    if (currentStatus === 'Partially Handed Over') {
      return 'Partial';
    }

    return 'Handed Over';
  }

  statusClass(request: MaterialRequest): string {
    const key = this.statusKey(this.status(request));

    return key === 'completed'
      ? 'badge badge-done'
      : `badge badge-${key}`;
  }

  actionLabel(request: MaterialRequest): string {
    const currentStatus = this.status(request);

    if (currentStatus === 'Fully Handed Over') {
      return 'View';
    }

    if (currentStatus === 'Partially Handed Over') {
      return 'Continue';
    }

    return this.activeType === 'tool'
      ? 'Hand Over Tools'
      : 'Hand Over Components';
  }

  openRequest(request: MaterialRequest): void {
    this.selectedRequest = request;

    if (this.status(request) === 'Fully Handed Over') {
      this.dialog = 'history';
      return;
    }

    this.quantities = {};

    request.materials.forEach((material: RequestMaterial) => {
      this.quantities[material.materialId] = 0;
    });

    this.confirmedPhysicalHandover = false;
    this.dialog = 'verification';
  }

  closeDialog(): void {
    this.dialog = 'none';
    this.selectedRequest = null;
    this.quantities = {};
    this.confirmedPhysicalHandover = false;
  }

  maxHandover(material: RequestMaterial): number {
    return material.remainingQty;
  }

  quantityChanged(material: RequestMaterial): void {
    const enteredQuantity =
      Number(this.quantities[material.materialId]) || 0;

    this.quantities[material.materialId] = Math.min(
      Math.max(enteredQuantity, 0),
      this.maxHandover(material)
    );
  }

  toggleMaterial(
    material: RequestMaterial,
    checked: boolean
  ): void {
    this.quantities[material.materialId] = checked
      ? this.maxHandover(material)
      : 0;
  }

  get selectedMaterials(): RequestMaterial[] {
    if (!this.selectedRequest) {
      return [];
    }

    return this.selectedRequest.materials.filter(
      (material: RequestMaterial) =>
        (this.quantities[material.materialId] || 0) > 0
    );
  }

  get canContinue(): boolean {
    return this.selectedMaterials.length > 0;
  }

  get totalRequested(): number {
    return (
      this.selectedRequest?.materials.reduce(
        (total: number, material: RequestMaterial) => total + material.requestedQty,
        0
      ) ?? 0
    );
  }

  get totalAlready(): number {
    return (
      this.selectedRequest?.materials.reduce(
        (total: number, material: RequestMaterial) => total + material.handedOverQty,
        0
      ) ?? 0
    );
  }

  get totalToday(): number {
    return Object.values(this.quantities).reduce(
      (total: number, quantity: number) => total + (Number(quantity) || 0),
      0
    );
  }

  get totalRemaining(): number {
    return (
      this.totalRequested -
      this.totalAlready -
      this.totalToday
    );
  }

  remainingAfterHandover(
    material: RequestMaterial
  ): number {
    return Math.max(
      material.remainingQty -
        (this.quantities[material.materialId] || 0),
      0
    );
  }

  showConfirmation(): void {
    if (!this.canContinue) {
      return;
    }

    this.confirmedPhysicalHandover = false;
    this.dialog = 'confirmation';
  }

  backToVerification(): void {
    this.dialog = 'verification';
  }

  confirmHandover(): void {
    if (
      !this.selectedRequest ||
      !this.confirmedPhysicalHandover
    ) {
      return;
    }

    const selectedRequest = this.selectedRequest;

    const handedMaterials = this.selectedMaterials.map(
      (material) => ({
        materialId: material.materialId,
        name: material.name,
        qty: this.quantities[material.materialId]
      })
    );

    handedMaterials.forEach((handedMaterial) => {
      const requestMaterial = selectedRequest.materials.find(
        (material) =>
          material.materialId === handedMaterial.materialId
      );

      if (!requestMaterial) {
        return;
      }

      requestMaterial.handedOverQty += handedMaterial.qty;
      requestMaterial.remainingQty = Math.max(
        requestMaterial.remainingQty - handedMaterial.qty,
        0
      );
    });

    if (!selectedRequest.handoverHistory) {
      selectedRequest.handoverHistory = [];
    }

    selectedRequest.handoverHistory.push({
      handoverNumber: selectedRequest.handoverHistory.length + 1,
      timestamp: new Date().toLocaleString('en-IN'),
      handedOverBy: 'Senior Faculty Override (Proxy for Lab In-Charge)',
      materials: handedMaterials
    });

    // Invoke Backend Issue Request API
    if (this.activeType === 'component') {
      this.componentInventoryService.approveRequest(selectedRequest.numericId, this.loggedInUserId).subscribe({
        next: () => console.log(`Component request ${selectedRequest.requestId} issued by Senior Faculty proxy.`),
        error: (err) => console.error('Backend component issue failed:', err)
      });
    } else if (this.activeType === 'tool') {
      this.toolInventoryService.issueRequest(selectedRequest.numericId, this.loggedInUserId).subscribe({
        next: () => console.log(`Tool request ${selectedRequest.requestId} issued by Senior Faculty proxy.`),
        error: (err) => console.error('Backend tool issue failed:', err)
      });
    }

    this.todayHandedOverItems += handedMaterials.reduce(
      (total, material) => total + material.qty,
      0
    );

    this.dialog = 'success';
  }

  closeSuccess(): void {
    this.dialog = 'none';
    this.selectedRequest = null;
    this.quantities = {};
    this.confirmedPhysicalHandover = false;
  }

  formatDate(value: string): string {
    if (!value) {
      return '—';
    }

    const parsedDate = new Date(value);

    if (Number.isNaN(parsedDate.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(parsedDate);
  }

  private counts(
    requests: MaterialRequest[]
  ): RequestCounts {
    return requests.reduce<RequestCounts>(
      (counts, request) => {
        const currentStatus = this.status(request);

        if (currentStatus === 'Ready for Handover') {
          counts.pending += 1;
        } else if (
          currentStatus === 'Partially Handed Over'
        ) {
          counts.partial += 1;
        } else {
          counts.completed += 1;
        }

        return counts;
      },
      {
        pending: 0,
        partial: 0,
        completed: 0
      }
    );
  }
}
