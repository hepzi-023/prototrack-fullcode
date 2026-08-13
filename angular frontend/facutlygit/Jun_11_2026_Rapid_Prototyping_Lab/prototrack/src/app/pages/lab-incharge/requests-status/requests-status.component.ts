// import { CommonModule } from '@angular/common';
// import { Component, OnInit } from '@angular/core';
// import { FormsModule } from '@angular/forms';
// import { forkJoin } from 'rxjs';
// import { finalize } from 'rxjs/operators';

// export type RequestType = 'tool' | 'component';
// export type RequestStatus = 'Ready for Handover' | 'Partially Handed Over' | 'Fully Handed Over';

// export interface RequestMaterial {
//   materialId: string;
//   name: string;
//   category: string;
//   requestedQty: number;
//   handedOverQty: number;
//   remainingQty: number;
//   unit: string;
// }

// export interface HandoverLog {
//   handoverNumber: number;
//   timestamp: string;
//   handedOverBy: string;
//   materials: Array<{ materialId: string; name: string; qty: number }>;
// }

// export interface MaterialRequest {
//   requestId: string;
//   requestDate: string;
//   requestTime?: string;
//   teamId: string;
//   teamName: string;
//   teamLeader: string;
//   faculty: string;
//   project: string;
//   materials: RequestMaterial[];
//   handoverHistory: HandoverLog[];
// }

// export interface RequestCounts {
//   pending: number;
//   partial: number;
//   completed: number;
// }

// import { ComponentInventoryService } from '../../../core/services/component-inventory.service';
// import { ToolInventoryService } from '../../../core/services/tool-inventory.service';
// import { InventoryService } from '../../../core/services/inventory.service';

// type MainView = 'dashboard' | 'queue';
// type DialogView =
//   | 'none'
//   | 'verification'
//   | 'confirmation'
//   | 'history'
//   | 'success';

// @Component({
//   selector: 'app-requests-status',
//   standalone: true,
//   imports: [CommonModule, FormsModule],
//   templateUrl: './requests-status.component.html',
//   styleUrl: './requests-status.component.css'
// })
// export class RequestsStatusComponent implements OnInit {
//   view: MainView = 'dashboard';
//   dialog: DialogView = 'none';
//   activeType: RequestType = 'tool';

//   toolRequests: MaterialRequest[] = [];
//   componentRequests: MaterialRequest[] = [];
//   selectedRequest: MaterialRequest | null = null;

//   quantities: Record<string, number> = {};
//   confirmedPhysicalHandover = false;

//   searchTerm = '';
//   facultyFilter = 'all';
//   statusFilter = 'all';
//   dateFilter = '';
//   sortOrder: 'oldest' | 'latest' = 'oldest';

//   currentPage = 1;
//   readonly pageSize = 10;
//   todayHandedOverItems = 0;

//   isLoading = false;
//   loadError = '';

//   service = {
//     getInventory: (): Record<string, { availableStock: number }> => ({})
//   };

//   constructor(
//     private componentInventoryService: ComponentInventoryService,
//     private toolInventoryService: ToolInventoryService,
//     private inventoryService: InventoryService
//   ) {}

// ngOnInit(): void {
//   this.loadRequests();
// }

// private loadRequests(): void {
//   this.isLoading = true;
//   this.loadError = '';

//   forkJoin({
//     cReqs: this.componentInventoryService.getComponentRequests(),
//     tReqs: this.toolInventoryService.getToolRequests()
//   })
//     .pipe(
//       finalize(() => {
//         this.isLoading = false;
//       })
//     )
//     .subscribe({
//       next: (res: any) => {

//         console.log('Component Requests', res.cReqs);
//         console.log('Tool Requests', res.tReqs);

//         this.componentRequests = (res.cReqs || []).map((cr: any) => ({
//           requestId: `REQ-CMP-${cr.componentRequestId}`,

//           requestDate: cr.requestDate
//             ? cr.requestDate.split('T')[0]
//             : '',

//           requestTime: cr.requestDate
//             ? new Date(cr.requestDate).toLocaleTimeString('en-IN')
//             : '',

//           teamId: `TEAM-${cr.projectId}`,
//           teamName: `Project #${cr.projectId}`,
//           teamLeader: `Student #${cr.requestedBy}`,
//           faculty: `Faculty #${cr.facultyId}`,
//           project: `Project #${cr.projectId}`,

//           materials: (cr.requestItems || []).map((item: any) => ({
//             materialId: String(item.itemId),
//             name: `Component ${item.itemId}`,
//             category: 'Component',

//             requestedQty:
//               item.approvedQuantity ||
//               item.requestedQuantity ||
//               0,

//             handedOverQty:
//               item.issuedQuantity || 0,

//             remainingQty:
//               (item.approvedQuantity ||
//                 item.requestedQuantity ||
//                 0) -
//               (item.issuedQuantity || 0),

//             unit: 'Nos'
//           })),

//           handoverHistory: []
//         }));

//         this.toolRequests = (res.tReqs || []).map((tr: any) => ({
//           requestId: `REQ-TOL-${tr.toolRequestId}`,

//           requestDate: tr.requestDate
//             ? tr.requestDate.split('T')[0]
//             : '',

//           requestTime: tr.requestDate
//             ? new Date(tr.requestDate).toLocaleTimeString('en-IN')
//             : '',

//           teamId: `TEAM-${tr.projectId}`,
//           teamName: `Project #${tr.projectId}`,
//           teamLeader: `Student #${tr.requestedBy}`,
//           faculty: `Faculty #${tr.facultyId}`,
//           project: `Project #${tr.projectId}`,

//           materials: (tr.requestItems || []).map((item: any) => ({
//             materialId: String(item.itemId),
//             name: `Tool ${item.itemId}`,
//             category: 'Tool',

//             requestedQty:
//               item.approvedQuantity ||
//               item.requestedQuantity ||
//               0,

//             handedOverQty:
//               item.issuedQuantity || 0,

//             remainingQty:
//               (item.approvedQuantity ||
//                 item.requestedQuantity ||
//                 0) -
//               (item.issuedQuantity || 0),

//             unit: 'Nos'
//           })),

//           handoverHistory: []
//         }));

//         console.log(this.componentRequests);
//         console.log(this.toolRequests);
//       },

//       error: (err) => {
//         console.error('Error loading requests:', err);
//         this.loadError =
//           'Failed to load requests from backend.';
//       }
//     });
// }
//   get activeRequests(): MaterialRequest[] {
//     return this.activeType === 'tool'
//       ? this.toolRequests
//       : this.componentRequests;
//   }

//   get toolCounts(): RequestCounts {
//     return this.counts(this.toolRequests);
//   }

//   get componentCounts(): RequestCounts {
//     return this.counts(this.componentRequests);
//   }

//   get faculties(): string[] {
//     const names = [
//       ...this.toolRequests,
//       ...this.componentRequests
//     ]
//       .map((request) => request.faculty)
//       .filter(Boolean);

//     return [...new Set(names)].sort();
//   }

//   get toolSummary(): number {
//     return this.toolCounts.pending + this.toolCounts.partial;
//   }

//   get componentSummary(): number {
//     return this.componentCounts.pending + this.componentCounts.partial;
//   }

//   get awaitingItems(): number {
//     return [
//       ...this.toolRequests,
//       ...this.componentRequests
//     ].reduce(
//       (requestTotal: number, request: MaterialRequest) =>
//         requestTotal +
//         request.materials.reduce(
//           (materialTotal: number, material: RequestMaterial) =>
//             materialTotal + material.remainingQty,
//           0
//         ),
//       0
//     );
//   }

//   get filteredRequests(): MaterialRequest[] {
//     const query = this.searchTerm.trim().toLowerCase();

//     return this.activeRequests
//       .filter((request: MaterialRequest) => {
//         const searchableContent = [
//           request.requestId,
//           request.teamId,
//           request.teamName,
//           request.teamLeader,
//           request.project,
//           request.faculty
//         ]
//           .join(' ')
//           .toLowerCase();

//         const requestStatus = this.status(request);

//         const matchesSearch =
//           !query || searchableContent.includes(query);

//         const matchesFaculty =
//           this.facultyFilter === 'all' ||
//           request.faculty === this.facultyFilter;

//         const matchesStatus =
//           this.statusFilter === 'all' ||
//           this.statusKey(requestStatus) === this.statusFilter;

//         const matchesDate =
//           !this.dateFilter ||
//           request.requestDate === this.dateFilter;

//         return (
//           matchesSearch &&
//           matchesFaculty &&
//           matchesStatus &&
//           matchesDate
//         );
//       })
//       .sort((first: MaterialRequest, second: MaterialRequest) => {
//         if (this.sortOrder === 'latest') {
//           return second.requestDate.localeCompare(first.requestDate);
//         }

//         return first.requestDate.localeCompare(second.requestDate);
//       });
//   }

//   get totalPages(): number {
//     return Math.max(
//       1,
//       Math.ceil(this.filteredRequests.length / this.pageSize)
//     );
//   }

//   get pagedRequests(): MaterialRequest[] {
//     const startIndex = (this.currentPage - 1) * this.pageSize;

//     return this.filteredRequests.slice(
//       startIndex,
//       startIndex + this.pageSize
//     );
//   }

//   get pageStart(): number {
//     if (this.filteredRequests.length === 0) {
//       return 0;
//     }

//     return (this.currentPage - 1) * this.pageSize + 1;
//   }

//   get pageEnd(): number {
//     return Math.min(
//       this.currentPage * this.pageSize,
//       this.filteredRequests.length
//     );
//   }

//   get pages(): number[] {
//     const visiblePageCount = Math.min(5, this.totalPages);
//     const maximumStartPage = Math.max(
//       1,
//       this.totalPages - visiblePageCount + 1
//     );
//     const startPage = Math.max(
//       1,
//       Math.min(this.currentPage - 2, maximumStartPage)
//     );

//     return Array.from(
//       { length: visiblePageCount },
//       (_, index) => startPage + index
//     );
//   }

//   openQueue(type: RequestType): void {
//     this.activeType = type;
//     this.resetFilters();
//     this.view = 'queue';
//   }

//   backToDashboard(): void {
//     this.view = 'dashboard';
//   }

//   resetFilters(): void {
//     this.searchTerm = '';
//     this.facultyFilter = 'all';
//     this.statusFilter = 'all';
//     this.dateFilter = '';
//     this.sortOrder = 'oldest';
//     this.currentPage = 1;
//   }

//   filtersChanged(): void {
//     this.currentPage = 1;
//   }

//   goToPage(page: number): void {
//     this.currentPage = Math.min(
//       Math.max(page, 1),
//       this.totalPages
//     );
//   }

//   status(request: MaterialRequest): RequestStatus {
//     const totalHandedOver = request.materials.reduce(
//       (total: number, material: RequestMaterial) => total + material.handedOverQty,
//       0
//     );

//     const totalRemaining = request.materials.reduce(
//       (total: number, material: RequestMaterial) => total + material.remainingQty,
//       0
//     );

//     if (totalHandedOver === 0) {
//       return 'Ready for Handover';
//     }

//     if (totalRemaining === 0) {
//       return 'Fully Handed Over';
//     }

//     return 'Partially Handed Over';
//   }

//   statusKey(
//     status: RequestStatus
//   ): 'ready' | 'partial' | 'completed' {
//     if (status === 'Ready for Handover') {
//       return 'ready';
//     }

//     if (status === 'Partially Handed Over') {
//       return 'partial';
//     }

//     return 'completed';
//   }

//   statusLabel(request: MaterialRequest): string {
//     const currentStatus = this.status(request);

//     if (currentStatus === 'Ready for Handover') {
//       return 'Awaiting Handover';
//     }

//     if (currentStatus === 'Partially Handed Over') {
//       return 'Partial';
//     }

//     return 'Handed Over';
//   }

//   statusClass(request: MaterialRequest): string {
//     const key = this.statusKey(this.status(request));

//     return key === 'completed'
//       ? 'badge badge-done'
//       : `badge badge-${key}`;
//   }

//   actionLabel(request: MaterialRequest): string {
//     const currentStatus = this.status(request);

//     if (currentStatus === 'Fully Handed Over') {
//       return 'View';
//     }

//     if (currentStatus === 'Partially Handed Over') {
//       return 'Continue';
//     }

//     return this.activeType === 'tool'
//       ? 'Hand Over Tools'
//       : 'Hand Over Components';
//   }

//   openRequest(request: MaterialRequest): void {
//     this.selectedRequest = request;

//     if (this.status(request) === 'Fully Handed Over') {
//       this.dialog = 'history';
//       return;
//     }

//     this.quantities = {};

//     request.materials.forEach((material: RequestMaterial) => {
//       this.quantities[material.materialId] = 0;
//     });

//     this.confirmedPhysicalHandover = false;
//     this.dialog = 'verification';
//   }

//   closeDialog(): void {
//     this.dialog = 'none';
//     this.selectedRequest = null;
//     this.quantities = {};
//     this.confirmedPhysicalHandover = false;
//   }

//   maxHandover(material: RequestMaterial): number {
//     return material.remainingQty;
//   }

//   quantityChanged(material: RequestMaterial): void {
//     const enteredQuantity =
//       Number(this.quantities[material.materialId]) || 0;

//     this.quantities[material.materialId] = Math.min(
//       Math.max(enteredQuantity, 0),
//       this.maxHandover(material)
//     );
//   }

//   toggleMaterial(
//     material: RequestMaterial,
//     checked: boolean
//   ): void {
//     this.quantities[material.materialId] = checked
//       ? this.maxHandover(material)
//       : 0;
//   }

//   get selectedMaterials(): RequestMaterial[] {
//     if (!this.selectedRequest) {
//       return [];
//     }

//     return this.selectedRequest.materials.filter(
//       (material: RequestMaterial) =>
//         (this.quantities[material.materialId] || 0) > 0
//     );
//   }

//   get canContinue(): boolean {
//     return this.selectedMaterials.length > 0;
//   }

//   get totalRequested(): number {
//     return (
//       this.selectedRequest?.materials.reduce(
//         (total: number, material: RequestMaterial) => total + material.requestedQty,
//         0
//       ) ?? 0
//     );
//   }

//   get totalAlready(): number {
//     return (
//       this.selectedRequest?.materials.reduce(
//         (total: number, material: RequestMaterial) => total + material.handedOverQty,
//         0
//       ) ?? 0
//     );
//   }

//   get totalToday(): number {
//     return Object.values(this.quantities).reduce(
//       (total: number, quantity: number) => total + (Number(quantity) || 0),
//       0
//     );
//   }

//   get totalRemaining(): number {
//     return (
//       this.totalRequested -
//       this.totalAlready -
//       this.totalToday
//     );
//   }

//   remainingAfterHandover(
//     material: RequestMaterial
//   ): number {
//     return Math.max(
//       material.remainingQty -
//         (this.quantities[material.materialId] || 0),
//       0
//     );
//   }

//   showConfirmation(): void {
//     if (!this.canContinue) {
//       return;
//     }

//     this.confirmedPhysicalHandover = false;
//     this.dialog = 'confirmation';
//   }

//   backToVerification(): void {
//     this.dialog = 'verification';
//   }

//   confirmHandover(): void {
//     if (
//       !this.selectedRequest ||
//       !this.confirmedPhysicalHandover
//     ) {
//       return;
//     }

//     const selectedRequest = this.selectedRequest;

//     const handedMaterials = this.selectedMaterials.map(
//       (material) => ({
//         materialId: material.materialId,
//         name: material.name,
//         qty: this.quantities[material.materialId]
//       })
//     );

//     handedMaterials.forEach((handedMaterial) => {
//       const requestMaterial = selectedRequest.materials.find(
//         (material) =>
//           material.materialId === handedMaterial.materialId
//       );

//       if (!requestMaterial) {
//         return;
//       }

//       requestMaterial.handedOverQty += handedMaterial.qty;
//       requestMaterial.remainingQty = Math.max(
//         requestMaterial.remainingQty - handedMaterial.qty,
//         0
//       );
//     });

//     selectedRequest.handoverHistory.push({
//       handoverNumber:
//         selectedRequest.handoverHistory.length + 1,
//       timestamp: new Date().toLocaleString('en-IN'),
//       handedOverBy: 'Ravi Kumar',
//       materials: handedMaterials
//     });

//     this.todayHandedOverItems += handedMaterials.reduce(
//       (total, material) => total + material.qty,
//       0
//     );

//     this.dialog = 'success';
//   }

//   closeSuccess(): void {
//     this.dialog = 'none';
//     this.selectedRequest = null;
//     this.quantities = {};
//     this.confirmedPhysicalHandover = false;
//   }

//   formatDate(value: string): string {
//     if (!value) {
//       return '—';
//     }

//     const parsedDate = new Date(value);

//     if (Number.isNaN(parsedDate.getTime())) {
//       return value;
//     }

//     return new Intl.DateTimeFormat('en-GB', {
//       day: '2-digit',
//       month: 'short',
//       year: 'numeric'
//     }).format(parsedDate);
//   }

//   private counts(
//     requests: MaterialRequest[]
//   ): RequestCounts {
//     return requests.reduce<RequestCounts>(
//       (counts, request) => {
//         const currentStatus = this.status(request);

//         if (currentStatus === 'Ready for Handover') {
//           counts.pending += 1;
//         } else if (
//           currentStatus === 'Partially Handed Over'
//         ) {
//           counts.partial += 1;
//         } else {
//           counts.completed += 1;
//         }

//         return counts;
//       },
//       {
//         pending: 0,
//         partial: 0,
//         completed: 0
//       }
//     );
//   }
// }

import { CommonModule } from '@angular/common';
import { Component, OnInit, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ComponentInventoryService } from '../../../core/services/component-inventory.service';
import { ToolInventoryService } from '../../../core/services/tool-inventory.service';

export type RequestType = 'tool' | 'component';
export type RequestStatus =
  | 'Ready for Handover'
  | 'Partially Handed Over'
  | 'Fully Handed Over';

export interface RequestMaterial {
  materialId: string;
  name: string;
  category: string;
  requestedQty: number;
  handedOverQty: number;
  remainingQty: number;
  unit: string;
}

export interface HandoverLog {
  handoverNumber: number;
  timestamp: string;
  handedOverBy: string;
  materials: Array<{ materialId: string; name: string; qty: number }>;
}

export interface MaterialRequest {
  requestId: string;
  rawId?: number;
  requestDate: string;
  requestTime?: string;
  teamId: string;
  teamName: string;
  teamLeader: string;
  faculty: string;
  project: string;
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
  styleUrls: ['./requests-status.component.css']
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

  searchTerm = '';
  facultyFilter = 'all';
  statusFilter = 'all';
  dateFilter = '';
  sortOrder: 'oldest' | 'latest' = 'oldest';

  currentPage = 1;
  readonly pageSize = 10;
  todayHandedOverItems = 0;

  isLoading = false;
  loadError = '';

  service = {
    getInventory: (): Record<string, { availableStock: number }> => ({})
  };

  constructor(
    private componentInventoryService: ComponentInventoryService,
    private toolInventoryService: ToolInventoryService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadRequests();
  }

  private loadRequests(): void {
    this.isLoading = true;
    this.loadError = '';

    this.loadComponentRequests();
    this.loadToolRequests();
  }

  private loadComponentRequests(): void {
    this.componentInventoryService.getComponentRequests().subscribe({
      next: (res: any) => {
        console.log('Component Requests API Response:', res);

        const componentData = Array.isArray(res)
          ? res
          : res?.data || [];

        this.componentRequests = componentData.map((cr: any) =>
          this.mapComponentRequest(cr)
        );

        console.log('Mapped Component Requests:', this.componentRequests);

        this.isLoading = false;
        this.cdr.markForCheck();
      },

      error: (err) => {
        console.error('Component request error:', err);
        this.loadError = 'Failed to load component requests.';
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private loadToolRequests(): void {
    this.toolInventoryService.getToolRequests().subscribe({
      next: (res: any) => {
        console.log('Tool Requests API Response:', res);

        const toolData = Array.isArray(res)
          ? res
          : res?.data || [];

        this.toolRequests = toolData.map((tr: any) =>
          this.mapToolRequest(tr)
        );

        console.log('Mapped Tool Requests:', this.toolRequests);
        this.cdr.markForCheck();
      },

      error: (err) => {
        console.error('Tool request error:', err);
        this.loadError = 'Failed to load tool requests.';
        this.cdr.markForCheck();
      }
    });
  }

  private mapComponentRequest(cr: any): MaterialRequest {
    return {
      requestId: `REQ-CMP-${cr.componentRequestId}`,
      rawId: cr.componentRequestId,

      requestDate: cr.requestDate
        ? cr.requestDate.split('T')[0]
        : '',

      requestTime: cr.requestDate
        ? new Date(cr.requestDate).toLocaleTimeString('en-IN')
        : '',

      teamId: `TEAM-${cr.projectId}`,
      teamName: `Project #${cr.projectId}`,
      teamLeader: `Student #${cr.requestedBy}`,
      faculty: `Faculty #${cr.facultyId}`,
      project: `Project #${cr.projectId}`,

      materials: this.extractRequestItems(cr).map((item: any) => {
        const requestedQty =
          item.requestedQuantity ||
          item.approvedQuantity ||
          item.quantity ||
          0;

        const handedOverQty =
          item.issuedQuantity ??
          item.handedOverQuantity ??
          0;

        return {
          materialId: String(
            item.itemId ??
            item.componentId ??
            item.materialId ??
            ''
          ),

          name: item.itemName
            ?? item.componentName
            ?? item.name
            ?? `Component ${item.itemId ?? item.componentId ?? ''}`,

          category: 'Component',

          requestedQty,

          handedOverQty,

          remainingQty: Math.max(
            requestedQty - handedOverQty,
            0
          ),

          unit: item.unit ?? 'Nos'
        };
      }),

      handoverHistory: []
    };
  }

  private mapToolRequest(tr: any): MaterialRequest {
    return {
      requestId: `REQ-TOL-${tr.toolRequestId}`,
      rawId: tr.toolRequestId,

      requestDate: tr.requestDate
        ? tr.requestDate.split('T')[0]
        : '',

      requestTime: tr.requestDate
        ? new Date(tr.requestDate).toLocaleTimeString('en-IN')
        : '',

      teamId: `TEAM-${tr.projectId}`,
      teamName: `Project #${tr.projectId}`,
      teamLeader: `Student #${tr.requestedBy}`,
      faculty: `Faculty #${tr.facultyId}`,
      project: `Project #${tr.projectId}`,

      materials: this.extractRequestItems(tr).map((item: any) => {
        const requestedQty =
          item.requestedQuantity ||
          item.approvedQuantity ||
          item.quantity ||
          0;

        const handedOverQty =
          item.issuedQuantity ??
          item.handedOverQuantity ??
          0;

        return {
          materialId: String(
            item.itemId ??
            item.toolId ??
            item.materialId ??
            ''
          ),

          name: item.itemName
            ?? item.toolName
            ?? item.name
            ?? `Tool ${item.itemId ?? item.toolId ?? ''}`,

          category: 'Tool',

          requestedQty,

          handedOverQty,

          remainingQty: Math.max(
            requestedQty - handedOverQty,
            0
          ),

          unit: item.unit ?? 'Nos'
        };
      }),

      handoverHistory: []
    };
  }

  private extractRequestItems(request: any): any[] {
    return (
      request.requestItems ||
      request.items ||
      request.componentRequestItems ||
      request.toolRequestItems ||
      request.materials ||
      []
    );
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
      (total: number, material: RequestMaterial) =>
        total + material.handedOverQty,
      0
    );

    const totalRemaining = request.materials.reduce(
      (total: number, material: RequestMaterial) =>
        total + material.remainingQty,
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
        (total: number, material: RequestMaterial) =>
          total + material.requestedQty,
        0
      ) ?? 0
    );
  }

  get totalAlready(): number {
    return (
      this.selectedRequest?.materials.reduce(
        (total: number, material: RequestMaterial) =>
          total + material.handedOverQty,
        0
      ) ?? 0
    );
  }

  get totalToday(): number {
    return Object.values(this.quantities).reduce(
      (total: number, quantity: number) =>
        total + (Number(quantity) || 0),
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
      handedOverBy: 'Ravi Kumar',
      materials: handedMaterials
    });

    this.todayHandedOverItems += handedMaterials.reduce(
      (total, material) => total + material.qty,
      0
    );

    const rawId = selectedRequest.rawId || Number(selectedRequest.requestId.replace(/\D/g, ''));
    const isTool = selectedRequest.requestId.includes('TOL');
    const loggedInUserId = Number(localStorage.getItem('userId') || 1);

    if (isTool) {
      this.toolInventoryService.issueRequest(rawId, loggedInUserId).subscribe({
        next: () => {
          this.loadRequests();
        },
        error: (err: any) => console.error('Failed to issue tool request on backend:', err)
      });
    } else {
      this.componentInventoryService.issueRequest(rawId, loggedInUserId).subscribe({
        next: () => {
          this.loadRequests();
        },
        error: (err: any) => console.error('Failed to issue component request on backend:', err)
      });
    }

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