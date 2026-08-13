import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';

import { InventoryService } from '../../../core/services/inventory.service';
import { UserService } from '../../../core/services/user.service';
import { DamageReport } from '../../../core/models/inventory';
import { UserResponse } from '../../../core/models/user';

export type AssetExceptionStatus = 'Open' | 'Waiting Approval' | 'Closed';

export interface ExceptionTimelineItem {
  stage?: string;
  date?: string;
  user?: string;
  detail?: string;
  time?: string;
  type?: string;
  title?: string;
  desc?: string;
}

export interface ExceptionDecision {
  type: string;
  decisionBy: string;
  date: string;
  remarks: string;
  attachment?: string;
}

export interface AssetException {
  id: string;
  asset: string;
  assetId: string;
  category: string;
  team: string;
  project: string;
  faculty: string;
  reportedOn: string;
  reportedBy?: string;
  returnedOn?: string;
  returnId?: string;
  daysOpen?: number;
  remarks?: string;
  type: 'Missing' | 'Damaged';
  status: AssetExceptionStatus;
  timeline: ExceptionTimelineItem[];
  details: {
    description: string;
    reportedBy: string;
    images?: string[];
  };
  decision?: ExceptionDecision;
}

type ViewName = 'list' | 'details' | 'decision';
type ExceptionTypeFilter = 'All' | 'Missing' | 'Damaged';
type StatusFilter = 'All' | AssetExceptionStatus;

@Component({
  selector: 'app-asset-exceptions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './asset-exceptions.component.html',
  styleUrl: './asset-exceptions.component.css'
})
export class AssetExceptionsComponent implements OnInit {
  exceptions: AssetException[] = [];
  selectedException: AssetException | null = null;
  currentView: ViewName = 'list';

  searchText = '';
  selectedFaculty = 'All';
  selectedStatus: StatusFilter = 'All';
  selectedType: ExceptionTypeFilter = 'All';
  selectedDate = '';
  isLoading = false;
  loadError = '';
  userNamesMap: Record<number, string> = {};

  constructor(
    private readonly inventoryService: InventoryService,
    private readonly userService: UserService
  ) {}

  ngOnInit(): void {
    this.loadUsersAndExceptions();
  }

  loadUsersAndExceptions(): void {
    this.isLoading = true;
    this.userService.getAllUsers()
      .pipe(
        catchError(() => of([] as UserResponse[]))
      )
      .subscribe({
        next: (users) => {
          if (users && users.length > 0) {
            users.forEach(u => {
              this.userNamesMap[u.userId] = u.name;
            });
          }
          this.loadAssetExceptions();
        },
        error: () => {
          this.loadAssetExceptions();
        }
      });
  }

  get filteredExceptions(): AssetException[] {
    const query = this.searchText.trim().toLowerCase();

    return this.exceptions.filter((item: AssetException) => {
      const searchableText = [
        item.id,
        item.asset,
        item.assetId,
        item.team,
        item.project,
        item.returnId
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch =
        !query || searchableText.includes(query);

      const matchesFaculty =
        this.selectedFaculty === 'All' ||
        item.faculty === this.selectedFaculty;

      const matchesStatus =
        this.selectedStatus === 'All' ||
        item.status === this.selectedStatus;

      const matchesType =
        this.selectedType === 'All' ||
        item.type === this.selectedType;

      const matchesDate =
        !this.selectedDate ||
        this.toIsoDate(item.reportedOn) === this.selectedDate;

      return (
        matchesSearch &&
        matchesFaculty &&
        matchesStatus &&
        matchesType &&
        matchesDate
      );
    });
  }

  get openCount(): number {
    return this.exceptions.filter(
      (item: AssetException) => item.status === 'Open'
    ).length;
  }

  get waitingCount(): number {
    return this.exceptions.filter(
      (item: AssetException) =>
        item.status === 'Waiting Approval'
    ).length;
  }

  get closedCount(): number {
    return this.exceptions.filter(
      (item: AssetException) => item.status === 'Closed'
    ).length;
  }

  get faculties(): string[] {
    return [
      ...new Set(
        this.exceptions
          .map((item: AssetException) => item.faculty)
          .filter(Boolean)
      )
    ].sort();
  }

  applyFilters(): void {
    // Filtering is performed by the filteredExceptions getter.
    // This method is used by the template's ngModelChange events.
  }

  clearFilters(): void {
    this.searchText = '';
    this.selectedFaculty = 'All';
    this.selectedStatus = 'All';
    this.selectedType = 'All';
    this.selectedDate = '';
  }

  filterByStatus(status: AssetExceptionStatus): void {
    this.selectedStatus =
      this.selectedStatus === status ? 'All' : status;
  }

  isStatusFilterActive(status: AssetExceptionStatus): boolean {
    return this.selectedStatus === status;
  }

  openException(item: AssetException): void {
    this.selectedException = item;
    this.currentView =
      item.status === 'Waiting Approval' ? 'decision' : 'details';
    this.scrollPageToTop();
  }

  showDetails(item: AssetException): void {
    this.selectedException = item;
    this.currentView = 'details';
    this.scrollPageToTop();
  }

  showDecision(item: AssetException): void {
    this.selectedException = item;
    this.currentView = 'decision';
    this.scrollPageToTop();
  }

  backToList(): void {
    this.currentView = 'list';
    this.selectedException = null;
    this.scrollPageToTop();
  }

  typeClass(item: AssetException): string {
    return item.type === 'Missing'
      ? 'badge missing'
      : 'badge damaged';
  }

  statusClass(status: AssetExceptionStatus): string {
    if (status === 'Waiting Approval') {
      return 'badge-status pending';
    }

    if (status === 'Closed') {
      return 'badge-status closed';
    }

    return 'badge-status open';
  }

  getDecisionBadgeClass(): 'open' | 'pending' | 'closed' {
    const decision = this.selectedException?.decision;

    if (!decision) {
      return 'pending';
    }

    return decision.type === 'Accepted' ? 'closed' : 'open';
  }

  getDecisionTitle(): string {
    return this.selectedException?.decision?.type ?? 'Under Review';
  }

  getDecisionBy(): string {
    return (
      this.selectedException?.decision?.decisionBy ??
      this.selectedException?.faculty ??
      'Not assigned'
    );
  }

  getDecisionDate(): string {
    return (
      this.selectedException?.decision?.date ??
      'Decision pending'
    );
  }

  getDecisionRemarks(): string {
    return (
      this.selectedException?.decision?.remarks ??
      'Senior Faculty review is in progress. No decision has been logged yet.'
    );
  }

  trackByExceptionId(
    index: number,
    item: AssetException
  ): string {
    return item.id;
  }

  trackByTimelineIndex(index: number): number {
    return index;
  }

  private loadAssetExceptions(): void {
    this.isLoading = true;
    this.loadError = '';

    this.inventoryService.getAllDamageReports()
      .pipe(
        catchError((err) => {
          console.warn('Error loading damage reports from backend:', err);
          return of([]);
        }),
        finalize(() => this.isLoading = false)
      )
      .subscribe({
        next: (res: any) => {
          console.log('Backend damage reports response:', res);
          const rawDamage: DamageReport[] = Array.isArray(res)
            ? res
            : (res?.data || []);

          if (rawDamage.length > 0) {
            this.exceptions = rawDamage.map((dr: DamageReport, index: number) => {
              let status: AssetExceptionStatus = 'Open';
              if (dr.ticketStatus === 'APPROVED' || dr.ticketStatus === 'CLOSED') {
                status = 'Closed';
              } else if (dr.ticketStatus === 'PENDING' || dr.ticketStatus === 'WAITING') {
                status = 'Waiting Approval';
              }

              const reportedByName = dr.reportedBy
                ? (this.userNamesMap[dr.reportedBy] || `User #${dr.reportedBy}`)
                : 'Student';

              const assignedFaculty = dr.assignedTo
                ? (this.userNamesMap[dr.assignedTo] || `User #${dr.assignedTo}`)
                : (dr.verifiedBy
                  ? (this.userNamesMap[dr.verifiedBy] || `User #${dr.verifiedBy}`)
                  : 'Lab Supervisor');

              return {
                id: `EXP-DR-${dr.damageId || index + 1}`,
                asset: `Item #${dr.itemId || 'N/A'}`,
                assetId: `ITEM-${dr.itemId || 'N/A'}`,
                category: dr.damageType || 'Inventory Damage',
                team: `Project #${dr.projectId || 'N/A'}`,
                project: `Project #${dr.projectId || 'N/A'}`,
                faculty: assignedFaculty,
                reportedOn: dr.createdAt ? this.toIsoDate(dr.createdAt) : 'Recently',
                reportedBy: reportedByName,
                returnedOn: dr.closedOn || dr.verifiedOn || 'N/A',
                remarks: dr.damageDescription || dr.resolutionNotes || '',
                type: (dr.damageType?.toLowerCase().includes('missing') ? 'Missing' : 'Damaged') as 'Missing' | 'Damaged',
                status,
                timeline: [
                  {
                    stage: 'Reported',
                    date: dr.createdAt || 'Recently',
                    user: reportedByName,
                    detail: dr.damageDescription || 'Damage report submitted.',
                    time: dr.createdAt || 'Recently',
                    title: 'Reported',
                    desc: dr.damageDescription || 'Damage report submitted.',
                    type: 'completed'
                  }
                ],
                details: {
                  description: dr.damageDescription || 'No detailed description provided.',
                  reportedBy: reportedByName
                },
                decision: dr.resolutionNotes ? {
                  type: dr.ticketStatus || 'Reviewed',
                  decisionBy: dr.verifiedBy
                    ? (this.userNamesMap[dr.verifiedBy] || `User #${dr.verifiedBy}`)
                    : 'Faculty',
                  date: dr.verifiedOn || dr.createdAt || 'Recently',
                  remarks: dr.resolutionNotes
                } : undefined
              };
            });
          } else {
            this.exceptions = [];
          }
        },
        error: (err) => {
          console.error('Unable to load asset exceptions:', err);
          this.loadError = 'Failed to load damage reports from backend.';
          this.exceptions = [];
        }
      });
  }

  private toIsoDate(value: string): string {
    if (!value) {
      return '';
    }

    const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (isoDatePattern.test(value)) {
      return value;
    }

    const parsedDate = new Date(value);

    if (Number.isNaN(parsedDate.getTime())) {
      return '';
    }

    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const day = String(parsedDate.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private scrollPageToTop(): void {
    const pageContent = document.querySelector<HTMLElement>('.page-content');

    if (pageContent) {
      pageContent.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
