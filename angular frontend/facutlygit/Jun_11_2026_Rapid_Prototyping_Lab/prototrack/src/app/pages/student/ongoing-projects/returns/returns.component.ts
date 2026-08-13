import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  Output,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, Observable, of } from 'rxjs';
import {
  catchError,
  finalize,
  map,
  switchMap
} from 'rxjs/operators';

import { ComponentInventoryService } from '../../../../core/services/component-inventory.service';
import { ToolInventoryService } from '../../../../core/services/tool-inventory.service';
import { ProjectService } from '../../../../core/services/project.service';

import {
  ComponentRequestItemResponseDto,
  ComponentRequestResponseDto,
  ComponentReturnDto,
  ComponentReturnItemDto,
  ComponentReturnResponseDto
} from '../../../../core/models/component-inventory';

import {
  ToolRequestItemResponseDto,
  ToolRequestResponseDto,
  ToolReturnDto,
  ToolReturnItemDto
} from '../../../../core/models/tool-inventory';

interface ProjectReference {
  projectId?: number | string;
  id?: number | string;
}

interface ReturnItem {
  name: string;
  qty: number;
  returnQty?: number;
  itemId: number;
}

interface ReturnRequest {
  id: string;
  date: string;
  status: string;
  purpose: string;
  cartItems: ReturnItem[];
  backendId: number;
  projectId: number;
  requestedBy: number;
}

interface ComponentReturnView {
  id: string;
  componentName: string;
  requestId: string;
  returnDate: string;
  condition: string;
  status: string;
  qty: number;
}

interface ToolReturnView {
  id: string;
  toolName: string;
  requestId: string;
  returnDate: string;
  condition: string;
  status: string;
  qty: number;
}

interface ReturnModalMeta {
  label: string;
  value: string;
}

interface ComponentRequestFilters {
  projectId?: number;
  requestedBy?: number;
  facultyId?: number;
  status?: string;
}

interface ComponentReturnFilters {
  projectId?: number;
  returnedBy?: number;
  receivedBy?: number;
  componentRequestId?: number;
  status?: string;
}

interface ToolRequestFilters {
  projectId?: number;
  requestedBy?: number;
  facultyId?: number;
  status?: string;
}

interface ToolReturnFilters {
  projectId?: number;
  returnedBy?: number;
  receivedBy?: number;
  status?: string;
}

interface ToolReturnItemResponse {
  toolReturnItemId?: number;
  toolReturnId?: number;
  itemId: number;
  itemName?: string;
  toolName?: string;
  returnedQuantity?: number;
  damagedQuantity?: number;
  lostQuantity?: number;
  condition?: string;
  status?: string;
  remarks?: string | null;
}

interface ToolReturnResponse {
  toolReturnId: number;
  toolRequestId: number;
  returnedBy: number;
  receivedBy?: number | null;
  returnDate?: string;
  createdAt?: string;
  returnStatus?: string;
  status?: string;
  remarks?: string | null;
  items?: ToolReturnItemResponse[];
  returnItems?: ToolReturnItemResponse[];
}

@Component({
  selector: 'app-returns',
  standalone: true,
  imports: [
    CommonModule
  ],
  templateUrl: './returns.component.html',
  styleUrls: [
    './returns.component.css'
  ]
})
export class ReturnsComponent implements OnInit, OnChanges {

  @Input() project: ProjectReference | null = null;

  @Output('backToProject')
  readonly backToProjectEvent = new EventEmitter<void>();

  memberRole = '';
  isScrum = false;
  isMember = false;
  roleLoading = true;

  dataLoading = false;
  submittingReturn = false;

  dataError = '';
  submitError = '';
  submitSuccess = '';

  activeReturnTab: 'components' | 'tools' = 'components';

  componentRequests: ReturnRequest[] = [];
  toolRequests: ReturnRequest[] = [];

  componentReturns: ComponentReturnView[] = [];
  toolReturns: ToolReturnView[] = [];

  activeComponentIssues: ReturnRequest[] = [];
  activeToolBorrows: ReturnRequest[] = [];

  showReturnDetailsModal = false;
  returnModalTitle = 'Request Details';
  returnModalMeta: ReturnModalMeta[] = [];

  selectedReturnRequest: ReturnRequest | null = null;

  selectedReturnLog:
    | ComponentReturnView
    | ToolReturnView
    | null = null;

  selectedReturnType:
    | 'component'
    | 'tool'
    | null = null;

  showCancelDialog = false;

  pendingCancelType:
    | 'components'
    | 'tools'
    | null = null;

  pendingCancelId: string | null = null;

  constructor(
    private readonly componentInventoryService: ComponentInventoryService,
    private readonly toolInventoryService: ToolInventoryService,
    private readonly projectService: ProjectService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadTraineeRole();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['project']) {
      this.loadReturnData();
      this.cdr.markForCheck();
    }
  }

  loadTraineeRole(): void {
    const userId = this.getUserId();

    if (userId === null) {
      this.roleLoading = false;
      this.dataError = 'Logged-in user information is missing.';
      this.loadReturnData();
      return;
    }

    this.roleLoading = true;

    this.projectService
      .getAllTeamMembers()
      .pipe(
        finalize(() => {
          this.roleLoading = false;
          this.loadReturnData();
        })
      )
      .subscribe({
        next: teamMembers => {
          const trainee = (teamMembers ?? []).find(
            member => Number(member.traineeId) === userId
          );

          this.memberRole = String(
            trainee?.memberRole ?? ''
          ).trim();

          const normalizedRole = this.memberRole.toLowerCase();

          // Allow scrum, spoc, leader, member or any team trainee on the project
          this.isScrum = normalizedRole === 'scrum' || normalizedRole === 'spoc' || normalizedRole === 'leader' || !normalizedRole || trainee !== undefined;
          this.isMember = !this.isScrum;
        },
        error: error => {
          console.error('Unable to load team member role:', error);

          this.memberRole = '';
          this.isScrum = true;
          this.isMember = false;
        }
      });
  }

  loadReturnData(): void {
    const projectId = this.getProjectId();
    const userId = this.getUserId();

    this.dataLoading = true;
    this.dataError = '';
    this.submitError = '';

    const componentRequestFilters: ComponentRequestFilters = {};
    const componentReturnFilters: ComponentReturnFilters = {};
    const toolRequestFilters: ToolRequestFilters = {};
    const toolReturnFilters: ToolReturnFilters = {};

    if (projectId !== null) {
      componentRequestFilters.projectId = projectId;
      componentReturnFilters.projectId = projectId;
      toolRequestFilters.projectId = projectId;
      toolReturnFilters.projectId = projectId;
    }

    if (userId !== null) {
      componentRequestFilters.requestedBy = userId;
      componentReturnFilters.returnedBy = userId;
      toolRequestFilters.requestedBy = userId;
      toolReturnFilters.returnedBy = userId;
    }

    forkJoin({
      componentRequests:
        this.componentInventoryService
          .getComponentRequests(componentRequestFilters)
          .pipe(
            catchError(error => {
              console.error('Failed to load component requests:', error);
              this.appendDataError('Unable to load component requests.');
              return of([] as ComponentRequestResponseDto[]);
            })
          ),

      toolRequests:
        this.toolInventoryService
          .getToolRequests(toolRequestFilters)
          .pipe(
            switchMap(requests =>
              this.loadToolRequestItems(requests ?? [])
            ),
            catchError(error => {
              console.error('Failed to load tool requests:', error);
              this.appendDataError('Unable to load tool requests.');
              return of([] as ToolRequestResponseDto[]);
            })
          ),

      componentReturns:
        this.componentInventoryService
          .getComponentReturns(componentReturnFilters)
          .pipe(
            catchError(error => {
              console.error('Failed to load component returns:', error);
              this.appendDataError('Unable to load component return history.');
              return of([] as ComponentReturnResponseDto[]);
            })
          ),

      toolReturns:
        this.toolInventoryService
          .getToolReturns(toolReturnFilters)
          .pipe(
            map(returns => (returns ?? []) as ToolReturnResponse[]),
            catchError(error => {
              console.error('Failed to load tool returns:', error);
              this.appendDataError('Unable to load tool return history.');
              return of([] as ToolReturnResponse[]);
            })
          )
    })
      .pipe(
        finalize(() => {
          this.dataLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: result => {
          this.componentRequests =
            result.componentRequests.map(request =>
              this.mapComponentRequest(request)
            );

          this.toolRequests =
            result.toolRequests.map(request =>
              this.mapToolRequest(request)
            );

          this.componentReturns =
            result.componentReturns.flatMap(componentReturn =>
              this.mapComponentReturn(componentReturn)
            );

          this.toolReturns =
            result.toolReturns.flatMap(toolReturn =>
              this.mapToolReturn(toolReturn)
            );

          this.renderComponentReturns();
          this.renderToolReturns();
          this.cdr.markForCheck();
        },
        error: error => {
          console.error('Failed to load return data:', error);
          this.dataError = 'Unable to load return information.';
          this.cdr.markForCheck();
        }
      });
  }

  loadComponentRequests(): void {
    const filters: ComponentRequestFilters = {};
    const projectId = this.getProjectId();
    const userId = this.getUserId();

    if (projectId !== null) {
      filters.projectId = projectId;
    }

    if (userId !== null) {
      filters.requestedBy = userId;
    }

    this.componentInventoryService
      .getComponentRequests(filters)
      .subscribe({
        next: requests => {
          this.componentRequests =
            (requests ?? []).map(request =>
              this.mapComponentRequest(request)
            );

          this.renderComponentReturns();
        },
        error: error => {
          console.error('Failed to load component requests:', error);

          this.componentRequests = [];
          this.activeComponentIssues = [];
          this.dataError = 'Unable to load component requests.';
        }
      });
  }

  loadToolRequests(): void {
    const filters: ToolRequestFilters = {};
    const projectId = this.getProjectId();
    const userId = this.getUserId();

    if (projectId !== null) {
      filters.projectId = projectId;
    }

    if (userId !== null) {
      filters.requestedBy = userId;
    }

    this.toolInventoryService
      .getToolRequests(filters)
      .pipe(
        switchMap(requests =>
          this.loadToolRequestItems(requests ?? [])
        )
      )
      .subscribe({
        next: requests => {
          this.toolRequests =
            requests.map(request =>
              this.mapToolRequest(request)
            );

          this.renderToolReturns();
        },
        error: error => {
          console.error('Failed to load tool requests:', error);

          this.toolRequests = [];
          this.activeToolBorrows = [];
          this.dataError = 'Unable to load tool requests.';
        }
      });
  }

  loadComponentReturns(): void {
    const filters: ComponentReturnFilters = {};
    const projectId = this.getProjectId();
    const userId = this.getUserId();

    if (projectId !== null) {
      filters.projectId = projectId;
    }

    if (userId !== null) {
      filters.returnedBy = userId;
    }

    this.componentInventoryService
      .getComponentReturns(filters)
      .subscribe({
        next: returns => {
          this.componentReturns =
            (returns ?? []).flatMap(componentReturn =>
              this.mapComponentReturn(componentReturn)
            );
        },
        error: error => {
          console.error('Failed to load component returns:', error);

          this.componentReturns = [];
          this.dataError = 'Unable to load component return history.';
        }
      });
  }

  loadToolReturns(): void {
    const filters: ToolReturnFilters = {};
    const projectId = this.getProjectId();
    const userId = this.getUserId();

    if (projectId !== null) {
      filters.projectId = projectId;
    }

    if (userId !== null) {
      filters.returnedBy = userId;
    }

    this.toolInventoryService
      .getToolReturns(filters)
      .subscribe({
        next: returns => {
          const toolReturnResponses =
            (returns ?? []) as ToolReturnResponse[];

          this.toolReturns =
            toolReturnResponses.flatMap(toolReturn =>
              this.mapToolReturn(toolReturn)
            );
        },
        error: error => {
          console.error('Failed to load tool returns:', error);

          this.toolReturns = [];
          this.dataError = 'Unable to load tool return history.';
        }
      });
  }

  private loadToolRequestItems(
    requests: ToolRequestResponseDto[]
  ): Observable<ToolRequestResponseDto[]> {
    if (!requests || requests.length === 0) {
      return of([]);
    }

    const requestsWithItems$: Observable<ToolRequestResponseDto>[] =
      requests.map((request: ToolRequestResponseDto) => {
        if (
          request.items &&
          Array.isArray(request.items) &&
          request.items.length > 0
        ) {
          return of(request);
        }

        return this.toolInventoryService
          .getByToolRequestId(request.toolRequestId)
          .pipe(
            map((response: any) => {
              const items: ToolRequestItemResponseDto[] =
                Array.isArray(response)
                  ? response
                  : Array.isArray(response?.items)
                    ? response.items
                    : Array.isArray(response?.requestItems)
                      ? response.requestItems
                      : Array.isArray(response?.toolRequestItems)
                        ? response.toolRequestItems
                        : [];

              return {
                ...request,
                items
              } as ToolRequestResponseDto;
            }),
            catchError((error: any) => {
              console.error(
                `Failed to load items for tool request ${request.toolRequestId}:`,
                error
              );

              return of({
                ...request,
                items: []
              } as ToolRequestResponseDto);
            })
          );
      });

    return forkJoin(requestsWithItems$);
  }

  private mapComponentRequest(
    request: ComponentRequestResponseDto
  ): ReturnRequest {
    const requestItems = request.requestItems ?? [];

    return {
      id: String(request.componentRequestId),
      backendId: Number(request.componentRequestId),
      date: this.formatBackendDate(
        request.requestDate || request.createdAt
      ),
      status: this.normalizeComponentStatus(request.approvalStatus),
      purpose: request.remarks ?? '',
      projectId: Number(request.projectId),
      requestedBy: Number(request.requestedBy),
      cartItems: requestItems.map(item =>
        this.mapComponentRequestItem(item)
      )
    };
  }

  private mapComponentRequestItem(
    item: ComponentRequestItemResponseDto
  ): ReturnItem {
    const issuedQuantity = Number(
      item.issuedQuantity ||
      item.approvedQuantity ||
      item.requestedQuantity ||
      0
    );

    return {
      name: this.getItemDisplayName(
        item,
        `Component ${item.itemId}`
      ),
      qty: issuedQuantity,
      returnQty: issuedQuantity,
      itemId: Number(item.itemId)
    };
  }

  private mapToolRequest(
    request: ToolRequestResponseDto
  ): ReturnRequest {
    const requestItems = request.items ?? [];

    return {
      id: String(request.toolRequestId),
      backendId: Number(request.toolRequestId),
      date: this.formatBackendDate(request.requestDate),
      status: this.normalizeToolStatus(request.approvalStatus),
      purpose: request.remarks ?? '',
      projectId: Number(request.projectId),
      requestedBy: Number(request.requestedBy),
      cartItems: requestItems.map(item =>
        this.mapToolRequestItem(item)
      )
    };
  }

  private mapToolRequestItem(
    item: ToolRequestItemResponseDto
  ): ReturnItem {
    const issuedQuantity = Number(
      item.issuedQuantity ||
      item.approvedQuantity ||
      item.requestedQuantity ||
      0
    );

    return {
      name: this.getItemDisplayName(
        item,
        `Tool ${item.itemId}`
      ),
      qty: issuedQuantity,
      returnQty: issuedQuantity,
      itemId: Number(item.itemId)
    };
  }

  private mapComponentReturn(
    componentReturn: ComponentReturnResponseDto
  ): ComponentReturnView[] {
    const returnItems = componentReturn.returnItems ?? [];

    if (returnItems.length === 0) {
      return [{
        id: String(componentReturn.componentReturnId),
        componentName: 'Component',
        requestId: String(componentReturn.componentRequestId ?? ''),
        returnDate: this.formatBackendDate(
          componentReturn.returnDate || componentReturn.createdAt
        ),
        condition: 'GOOD',
        status: this.normalizeReturnStatus(componentReturn.returnStatus),
        qty: 0
      }];
    }

    return returnItems.map(returnItem => ({
      id: String(returnItem.returnItemId),
      componentName: this.getItemDisplayName(
        returnItem,
        `Component ${returnItem.itemId}`
      ),
      requestId: String(componentReturn.componentRequestId ?? ''),
      returnDate: this.formatBackendDate(
        componentReturn.returnDate || componentReturn.createdAt
      ),
      condition: returnItem.condition || 'GOOD',
      status: this.normalizeReturnStatus(componentReturn.returnStatus),
      qty: Number(returnItem.returnedQuantity || 0)
    }));
  }

  private mapToolReturn(
    toolReturn: ToolReturnResponse
  ): ToolReturnView[] {
    const returnItems =
      toolReturn.items ??
      toolReturn.returnItems ??
      [];

    const rawStatus = String(
      toolReturn.returnStatus ||
      toolReturn.status ||
      'Pending'
    );

    const normalizedStatus = this.normalizeReturnStatus(rawStatus);

    if (returnItems.length === 0) {
      return [{
        id: String(toolReturn.toolReturnId),
        toolName: 'Tool',
        requestId: String(toolReturn.toolRequestId),
        returnDate: this.formatBackendDate(
          toolReturn.returnDate || toolReturn.createdAt
        ),
        condition: 'GOOD',
        status: normalizedStatus,
        qty: 0
      }];
    }

    return returnItems.map(returnItem => ({
      id: String(
        returnItem.toolReturnItemId ??
        toolReturn.toolReturnId
      ),
      toolName:
        returnItem.toolName ??
        returnItem.itemName ??
        `Tool ${returnItem.itemId}`,
      requestId: String(toolReturn.toolRequestId),
      returnDate: this.formatBackendDate(
        toolReturn.returnDate || toolReturn.createdAt
      ),
      condition: returnItem.condition || 'GOOD',
      status: normalizedStatus,
      qty: Number(returnItem.returnedQuantity || 0)
    }));
  }

  private normalizeComponentStatus(
    status: string | null | undefined
  ): string {
    const value = String(status ?? '').trim().toLowerCase();

    const statusMap: Record<string, string> = {
      pending: 'Pending',
      approved: 'Approved',
      issued: 'Issued',
      returned: 'Returned',
      rejected: 'Rejected',
      cancelled: 'Cancelled',
      completed: 'Completed'
    };

    return statusMap[value] ?? String(status ?? '');
  }

  private normalizeToolStatus(
    status: string | null | undefined
  ): string {
    const value = String(status ?? '').trim().toLowerCase();

    const statusMap: Record<string, string> = {
      pending: 'Pending',
      approved: 'Approved',
      issued: 'Borrowed',
      borrowed: 'Borrowed',
      returned: 'Returned',
      rejected: 'Rejected',
      cancelled: 'Cancelled',
      completed: 'Completed'
    };

    return statusMap[value] ?? String(status ?? '');
  }

  private normalizeReturnStatus(
    status: string | null | undefined
  ): string {
    const value = String(status ?? '').trim().toLowerCase();

    const statusMap: Record<string, string> = {
      pending: 'Pending',
      received: 'Received',
      returned: 'Returned',
      completed: 'Completed',
      verified: 'Completed',
      approved: 'Approved',
      rejected: 'Rejected',
      cancelled: 'Cancelled'
    };

    return statusMap[value] ?? String(status ?? 'Pending');
  }

  renderComponentReturns(): void {
    const completedReturnReqIds = new Set(
      this.componentReturns
        .filter(r => ['completed', 'received', 'returned', 'verified'].includes(String(r.status ?? '').toLowerCase()))
        .map(r => String(r.requestId))
    );

    this.activeComponentIssues =
      this.componentRequests.filter(
        request =>
          ['issued', 'borrowed'].includes(
            request.status.toLowerCase()
          ) &&
          !completedReturnReqIds.has(String(request.id)) &&
          request.cartItems.some(item => item.qty > 0)
      );
    this.cdr.markForCheck();
  }

  renderToolReturns(): void {
    const completedReturnReqIds = new Set(
      this.toolReturns
        .filter(r => ['completed', 'received', 'returned', 'verified'].includes(String(r.status ?? '').toLowerCase()))
        .map(r => String(r.requestId))
    );

    this.activeToolBorrows =
      this.toolRequests.filter(
        request =>
          ['borrowed', 'issued'].includes(
            request.status.toLowerCase()
          ) &&
          !completedReturnReqIds.has(String(request.id)) &&
          request.cartItems.some(item => item.qty > 0)
      );
    this.cdr.markForCheck();
  }

  switchReturnTab(tab: 'components' | 'tools'): void {
    this.activeReturnTab = tab;

    if (tab === 'components') {
      this.renderComponentReturns();
    } else {
      this.renderToolReturns();
    }
  }

  getItemsString(items: ReturnItem[]): string {
    if (!items || items.length === 0) {
      return 'No items';
    }

    return items
      .map(item => `${item.name} × ${item.qty}`)
      .join(', ');
  }

  getReturnItemName(
    item: ComponentReturnView | ToolReturnView,
    type: 'component' | 'tool'
  ): string {
    if (type === 'component') {
      return (item as ComponentReturnView).componentName;
    }

    return (item as ToolReturnView).toolName;
  }

  private getItemDisplayName(
    item: unknown,
    fallback: string
  ): string {
    const value = item as {
      componentName?: string;
      toolName?: string;
      itemName?: string;
      name?: string;
    };

    return (
      value.componentName ??
      value.toolName ??
      value.itemName ??
      value.name ??
      fallback
    );
  }

  viewActiveReturnDetails(
    requestId: string,
    type: 'component' | 'tool'
  ): void {
    const requests =
      type === 'component'
        ? this.componentRequests
        : this.toolRequests;

    const request =
      requests.find(item => item.id === requestId);

    if (!request) {
      this.submitError =
        'The selected request could not be found.';
      return;
    }

    this.submitError = '';
    this.submitSuccess = '';

    this.selectedReturnRequest = {
      ...request,
      cartItems: request.cartItems.map(item => ({
        ...item,
        returnQty: item.qty
      }))
    };

    this.selectedReturnLog = null;
    this.selectedReturnType = type;

    this.returnModalTitle =
      type === 'component'
        ? 'Component Return Details'
        : 'Tool Return Details';

    this.returnModalMeta = [
      {
        label:
          type === 'component'
            ? 'Request ID'
            : 'Borrow ID',
        value: request.id
      },
      {
        label: 'Status',
        value: request.status
      },
      {
        label: 'Date Submitted',
        value: request.date
      }
    ];

    this.showReturnDetailsModal = true;
  }

  viewComponentReturnDetails(returnId: string): void {
    const returnItem =
      this.componentReturns.find(item => item.id === returnId);

    if (!returnItem) {
      return;
    }

    this.selectedReturnRequest = null;
    this.selectedReturnLog = returnItem;
    this.selectedReturnType = 'component';

    this.returnModalTitle = 'Component Return Details';

    this.returnModalMeta = [
      {
        label: 'Return ID',
        value: returnItem.id
      },
      {
        label: 'Request ID',
        value: returnItem.requestId
      },
      {
        label: 'Status',
        value: returnItem.status
      },
      {
        label: 'Return Date',
        value: returnItem.returnDate
      },
      {
        label: 'Condition',
        value: returnItem.condition
      },
      {
        label: 'Quantity',
        value: String(returnItem.qty)
      }
    ];

    this.showReturnDetailsModal = true;
  }

  viewToolReturnDetails(returnId: string): void {
    const returnItem =
      this.toolReturns.find(item => item.id === returnId);

    if (!returnItem) {
      return;
    }

    this.selectedReturnRequest = null;
    this.selectedReturnLog = returnItem;
    this.selectedReturnType = 'tool';

    this.returnModalTitle = 'Tool Return Details';

    this.returnModalMeta = [
      {
        label: 'Return ID',
        value: returnItem.id
      },
      {
        label: 'Request ID',
        value: returnItem.requestId
      },
      {
        label: 'Status',
        value: returnItem.status
      },
      {
        label: 'Return Date',
        value: returnItem.returnDate
      },
      {
        label: 'Condition',
        value: returnItem.condition
      },
      {
        label: 'Quantity',
        value: String(returnItem.qty)
      }
    ];

    this.showReturnDetailsModal = true;
  }

  updateReturnQuantity(
    item: ReturnItem,
    value: string | number
  ): void {
    const parsedValue = Number(value);

    if (!Number.isFinite(parsedValue)) {
      item.returnQty = 0;
      return;
    }

    item.returnQty = Math.min(
      Math.max(Math.floor(parsedValue), 0),
      item.qty
    );
  }

  submitPossessionReturn(): void {
    this.submitError = '';
    this.submitSuccess = '';

    if (!this.isScrum) {
      this.submitError =
        'Only Scrum members can submit component or tool returns.';
      return;
    }

    if (
      !this.selectedReturnRequest ||
      !this.selectedReturnType
    ) {
      this.submitError =
        'Return request information is missing.';
      return;
    }

    if (this.submittingReturn) {
      return;
    }

    const userId = this.getUserId();
    const projectId = this.getProjectId();
    const request = this.selectedReturnRequest;

    const reqId = String(request.id);
    const existingReturn = this.selectedReturnType === 'tool'
      ? this.toolReturns.find(r => String(r.requestId) === reqId)
      : this.componentReturns.find(r => String(r.requestId) === reqId);

    if (existingReturn) {
      this.submitError = `A return request has already been submitted for Borrow ID #${reqId}.`;
      return;
    }

    if (userId === null) {
      this.submitError =
        'Logged-in user information is missing.';
      return;
    }

    if (
      !Number.isFinite(request.backendId) ||
      request.backendId <= 0
    ) {
      this.submitError =
        'Backend request ID is missing.';
      return;
    }

    if (request.cartItems.length === 0) {
      this.submitError =
        'No issued items are available for return.';
      return;
    }

    const invalidItem =
      request.cartItems.some(
        item =>
          !Number.isFinite(item.itemId) ||
          item.itemId <= 0
      );

    if (invalidItem) {
      this.submitError =
        'Item information is missing. Please reload the page and try again.';
      return;
    }

    this.submittingReturn = true;

    if (this.selectedReturnType === 'component') {
      if (projectId === null) {
        this.submittingReturn = false;
        this.submitError = 'Project information is missing.';
        return;
      }

      this.submitComponentReturn(request, userId, projectId);
      return;
    }

    this.submitToolReturn(request, userId);
  }

  private submitComponentReturn(
    request: ReturnRequest,
    userId: number,
    projectId: number
  ): void {
    const returnItems: ComponentReturnItemDto[] =
      request.cartItems
        .map(item => {
          const returnedQuantity =
            Math.min(
              Math.max(
                Math.floor(item.returnQty ?? item.qty),
                0
              ),
              item.qty
            );

          return {
            itemId: item.itemId,
            issuedQuantity: item.qty,
            returnedQuantity,
            consumedQuantity: 0,
            damagedQuantity: 0,
            lostQuantity: 0,
            condition: 'GOOD',
            remarks: ''
          };
        })
        .filter(item => item.returnedQuantity > 0);

    if (returnItems.length === 0) {
      this.submittingReturn = false;
      this.submitError =
        'Please select at least one component quantity to return.';
      return;
    }

    const payload: ComponentReturnDto = {
      componentRequestId: request.backendId,
      projectId,
      returnedBy: userId,
      remarks: 'Components returned by Scrum member',
      returnItems
    };

    this.componentInventoryService
      .createComponentReturn(payload)
      .pipe(
        finalize(() => {
          this.submittingReturn = false;
        })
      )
      .subscribe({
        next: () => {
          this.closeReturnDetailsModal();

          this.submitSuccess =
            'Component return request submitted successfully.';

          this.loadComponentRequests();
          this.loadComponentReturns();
        },
        error: error => {
          console.error('Component return failed:', error);

          this.submitError =
            this.getBackendErrorMessage(
              error,
              'Unable to submit component return.'
            );
        }
      });
  }

  private submitToolReturn(
    request: ReturnRequest,
    userId: number
  ): void {
    const items: ToolReturnItemDto[] =
      request.cartItems
        .map(item => {
          const returnedQuantity =
            Math.min(
              Math.max(
                Math.floor(item.returnQty ?? item.qty),
                0
              ),
              item.qty
            );

          return {
            itemId: item.itemId,
            returnedQuantity,
            damagedQuantity: 0,
            lostQuantity: 0,
            condition: 'GOOD',
            remarks: ''
          };
        })
        .filter(item => item.returnedQuantity > 0);

    if (items.length === 0) {
      this.submittingReturn = false;
      this.submitError =
        'Please select at least one tool quantity to return.';
      return;
    }

    const payload: ToolReturnDto = {
      toolRequestId: request.backendId,
      returnedBy: userId,
      remarks: 'Tools returned by Scrum member',
      items
    };

    this.toolInventoryService
      .createToolReturn(payload)
      .pipe(
        finalize(() => {
          this.submittingReturn = false;
        })
      )
      .subscribe({
        next: () => {
          this.closeReturnDetailsModal();

          this.submitSuccess =
            'Tool return request submitted successfully.';

          this.loadToolRequests();
          this.loadToolReturns();
        },
        error: error => {
          console.error('Tool return failed:', error);

          this.submitError =
            this.getBackendErrorMessage(
              error,
              'Unable to submit tool return.'
            );
        }
      });
  }

  rtTriggerCancel(
    type: 'components' | 'tools',
    id: string
  ): void {
    this.pendingCancelType = type;
    this.pendingCancelId = id;
    this.showCancelDialog = true;
  }

  closeCancelDialog(): void {
    this.showCancelDialog = false;
    this.pendingCancelType = null;
    this.pendingCancelId = null;
  }

  confirmCancelRequest(): void {
    if (
      !this.pendingCancelType ||
      !this.pendingCancelId
    ) {
      return;
    }

    const requestId = Number(this.pendingCancelId);

    if (
      !Number.isFinite(requestId) ||
      requestId <= 0
    ) {
      this.submitError = 'Invalid request ID.';
      this.closeCancelDialog();
      return;
    }

    const cancellationType = this.pendingCancelType;

    this.submittingReturn = true;
    this.submitError = '';
    this.submitSuccess = '';

    const deleteRequest$ =
      cancellationType === 'components'
        ? this.componentInventoryService
            .deleteComponentRequest(requestId)
        : this.toolInventoryService
            .deleteToolRequest(requestId);

    deleteRequest$
      .pipe(
        finalize(() => {
          this.submittingReturn = false;
        })
      )
      .subscribe({
        next: () => {
          this.closeCancelDialog();
          this.closeReturnDetailsModal();

          this.submitSuccess =
            'Request cancelled successfully.';

          if (cancellationType === 'components') {
            this.loadComponentRequests();
          } else {
            this.loadToolRequests();
          }
        },
        error: error => {
          console.error('Failed to cancel request:', error);

          this.submitError =
            this.getBackendErrorMessage(
              error,
              'Unable to cancel the request.'
            );
        }
      });
  }

  rtCanCancel(status: string): boolean {
    const normalized =
      String(status ?? '')
        .trim()
        .toLowerCase();

    return (
      normalized === 'pending' ||
      normalized === 'approval pending' ||
      normalized === 'approval-pending'
    );
  }

  closeReturnDetailsModal(event?: Event): void {
    if (
      event &&
      event.target !== event.currentTarget
    ) {
      return;
    }

    this.showReturnDetailsModal = false;
    this.selectedReturnRequest = null;
    this.selectedReturnLog = null;
    this.selectedReturnType = null;
    this.returnModalMeta = [];
  }

  getStatusStyle(status: string): Record<string, string> {
    const normalized =
      String(status ?? '')
        .trim()
        .toLowerCase();

    const commonStyle: Record<string, string> = {
      padding: '4px 12px',
      'border-radius': '20px',
      'font-size': '12.5px',
      'font-weight': '700',
      display: 'inline-block'
    };

    if (
      normalized === 'returned' ||
      normalized === 'completed' ||
      normalized === 'received'
    ) {
      return {
        ...commonStyle,
        background: '#dcfce7',
        color: '#166534'
      };
    }

    if (normalized === 'pending') {
      return {
        ...commonStyle,
        background: '#fef3c7',
        color: '#92400e'
      };
    }

    if (
      normalized === 'issued' ||
      normalized === 'approved'
    ) {
      return {
        ...commonStyle,
        background: '#dbeafe',
        color: '#1d4ed8'
      };
    }

    if (normalized === 'borrowed') {
      return {
        ...commonStyle,
        background: '#ffedd5',
        color: '#c2410c'
      };
    }

    if (
      normalized === 'rejected' ||
      normalized === 'cancelled'
    ) {
      return {
        ...commonStyle,
        background: '#fee2e2',
        color: '#b91c1c'
      };
    }

    return {
      ...commonStyle,
      background: '#f1f5f9',
      color: '#475569'
    };
  }

  private getUserId(): number | null {
    const storedUserId =
      localStorage.getItem('userId');

    if (
      storedUserId === null ||
      storedUserId.trim() === ''
    ) {
      return 1;
    }

    const userId = Number(storedUserId);

    return (
      Number.isFinite(userId) &&
      userId > 0
    )
      ? userId
      : 1;
  }

  private getProjectId(): number | null {
    const rawId =
      this.project?.projectId ??
      localStorage.getItem('projectId') ??
      (typeof this.project?.id === 'number' ? this.project.id : null);

    if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
      const parsed = Number(rawId);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }

    if (typeof this.project?.id === 'string' && this.project.id.startsWith('PRJ-')) {
      const parsedId = parseInt(this.project.id.replace('PRJ-', ''), 10);
      if (Number.isFinite(parsedId) && parsedId > 0) {
        return parsedId;
      }
    }

    return 1;
  }

  private formatBackendDate(
    value:
      | string
      | Date
      | null
      | undefined
  ): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    const day =
      String(date.getDate()).padStart(2, '0');

    const monthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec'
    ];

    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();

    return `${day}-${month}-${year}`;
  }

  private getBackendErrorMessage(
    error: unknown,
    defaultMessage: string
  ): string {
    const backendError =
      error as {
        error?: {
          message?: string;
          error?: string;
        };
        message?: string;
      };

    return (
      backendError.error?.message ||
      backendError.error?.error ||
      backendError.message ||
      defaultMessage
    );
  }

  private appendDataError(message: string): void {
    this.dataError =
      this.dataError
        ? `${this.dataError} ${message}`
        : message;
  }

  backToProject(): void {
    this.backToProjectEvent.emit();
  }

} 