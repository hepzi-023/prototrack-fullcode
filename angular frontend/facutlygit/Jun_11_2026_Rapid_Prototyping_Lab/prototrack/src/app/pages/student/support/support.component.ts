import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit
} from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse
} from '@angular/common/http';
import {
  FormsModule,
  NgForm
} from '@angular/forms';
import {
  catchError,
  finalize,
  forkJoin,
  map,
  Observable,
  of,
  Subscription
} from 'rxjs';

import {
  EnquiryRequest,
  EnquiryResponse
} from '../../../core/models/enquiry';

import {
  UserService
} from '../../../core/services/user.service';

type SupportTab = 'open' | 'answered';

type TicketStatus =
  | 'Pending'
  | 'In Progress'
  | 'Answered'
  | 'Closed';

type CommentRole = 'Faculty' | 'Student';

interface TicketComment {
  id: string;
  author: string;
  role: CommentRole;
  date: string;
  content: string;
  reopen?: boolean;
}

interface SupportTicket {
  id: string;
  backendId: number;
  userId: number;
  facultyId: number;
  subject: string;
  description: string;
  status: TicketStatus;
  created: string;
  updated: string;
  assignee: string;
  attachmentName?: string;
  comments: TicketComment[];
}

interface UserLookup {
  userId: number;
  name: string;
  roleName: string;
}

@Component({
  selector: 'app-support',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './support.component.html',
  styleUrl: './support.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportComponent implements OnInit, OnDestroy {
  private readonly apiUrl =
    'http://localhost:8081/api/enquiries';

  activeTab: SupportTab = 'open';

  tickets: SupportTicket[] = [];
  selectedTicket: SupportTicket | null = null;

  isRaiseModalOpen = false;

  newDescription = '';
  newTicketSubmitted = false;

  replyText = '';
  replySubmitted = false;

  isLoading = false;
  isLoadingDetail = false;
  isSubmittingTicket = false;
  isSubmittingReply = false;

  loadErrorMessage = '';
  ticketErrorMessage = '';
  replyErrorMessage = '';

  private currentUserId = 3;
  private currentUserName = 'Student';
  private currentFacultyId: number | null = null;

  private readonly subscriptions =
    new Subscription();

  constructor(
    private readonly http: HttpClient,
    private readonly userService: UserService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.currentUserId =
      this.resolveCurrentUserId() ?? 3;

    this.currentUserName =
      this.resolveCurrentUserName();

    this.currentFacultyId =
      this.resolveFacultyId();

    this.loadEnquiries();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.unlockBodyScroll();
  }

  get openTickets(): SupportTicket[] {
    return this.tickets.filter(
      (ticket: SupportTicket) =>
        ticket.status === 'Pending' ||
        ticket.status === 'In Progress'
    );
  }

  get answeredTickets(): SupportTicket[] {
    return this.tickets.filter(
      (ticket: SupportTicket) =>
        ticket.status === 'Answered' ||
        ticket.status === 'Closed'
    );
  }

  loadEnquiries(): void {
    if (this.isLoading) {
      return;
    }

    this.isLoading = true;
    this.loadErrorMessage = '';

    const userId =
      this.resolveCurrentUserId() ??
      this.currentUserId ??
      3;

    this.currentUserId = userId;

    const subscription = this.http
      .get<EnquiryResponse[]>(
        `${this.apiUrl}/user/${userId}`
      )
      .pipe(
        map((response: unknown) =>
          this.extractEnquiryArray(response)
        ),
        catchError((error: HttpErrorResponse) => {
          console.error(
            'Unable to load enquiries.',
            error
          );

          this.loadErrorMessage =
            this.getLoadErrorMessage(error);

          return of([] as EnquiryResponse[]);
        }),
        finalize(() => {
          this.isLoading = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe((enquiries: EnquiryResponse[]) => {
        this.resolveFacultyNames(enquiries);
      });

    this.subscriptions.add(subscription);
  }

  retryLoad(): void {
    this.loadEnquiries();
  }

  setTab(tab: SupportTab): void {
    this.activeTab = tab;
    this.selectedTicket = null;
    this.ticketErrorMessage = '';

    this.resetReplyForm();
    this.changeDetector.markForCheck();
  }

  viewTicketDetail(
    ticket: SupportTicket
  ): void {
    this.selectedTicket = ticket;
    this.ticketErrorMessage = '';

    this.resetReplyForm();
    this.scrollPageToTop();

    if (
      !Number.isFinite(ticket.backendId) ||
      ticket.backendId <= 0
    ) {
      this.ticketErrorMessage =
        'Invalid enquiry ID.';

      this.changeDetector.markForCheck();
      return;
    }

    this.isLoadingDetail = true;

    const subscription = this.http
      .get<EnquiryResponse>(
        `${this.apiUrl}/${ticket.backendId}`
      )
      .pipe(
        map((response: unknown) =>
          this.extractSingleEnquiry(response)
        ),
        catchError((error: HttpErrorResponse) => {
          console.error(
            'Unable to load enquiry details.',
            error
          );

          this.ticketErrorMessage =
            'Unable to load query details.';

          return of(null);
        }),
        finalize(() => {
          this.isLoadingDetail = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe(
        (enquiry: EnquiryResponse | null) => {
          if (!enquiry) {
            return;
          }

          this.resolveSingleEnquiry(enquiry);
        }
      );

    this.subscriptions.add(subscription);
  }

  closeTicketDetail(): void {
    if (
      this.selectedTicket?.status === 'Answered' ||
      this.selectedTicket?.status === 'Closed'
    ) {
      this.activeTab = 'answered';
    } else {
      this.activeTab = 'open';
    }

    this.selectedTicket = null;
    this.ticketErrorMessage = '';

    this.resetReplyForm();
    this.scrollPageToTop();

    this.changeDetector.markForCheck();
  }

  openRaiseModal(): void {
    this.resetNewTicketForm();

    this.currentUserId =
      this.resolveCurrentUserId() ?? 3;

    this.currentUserName =
      this.resolveCurrentUserName();

    this.currentFacultyId =
      this.resolveFacultyId();

    this.isRaiseModalOpen = true;

    this.lockBodyScroll();
    this.changeDetector.markForCheck();
  }

  closeRaiseModal(): void {
    if (this.isSubmittingTicket) {
      return;
    }

    this.isRaiseModalOpen = false;

    this.resetNewTicketForm();
    this.unlockBodyScroll();

    this.changeDetector.markForCheck();
  }

  submitNewTicket(form: NgForm): void {
    if (this.isSubmittingTicket) {
      return;
    }

    this.newTicketSubmitted = true;
    this.ticketErrorMessage = '';

    const description =
      this.newDescription.trim();

    if (!description) {
      this.ticketErrorMessage =
        'Please enter your query.';

      form.control.markAllAsTouched();
      this.changeDetector.markForCheck();
      return;
    }

    if (description.length < 5) {
      this.ticketErrorMessage =
        'Query must contain at least 5 characters.';

      form.control.markAllAsTouched();
      this.changeDetector.markForCheck();
      return;
    }

    if (description.length > 2000) {
      this.ticketErrorMessage =
        'Query cannot exceed 2000 characters.';

      form.control.markAllAsTouched();
      this.changeDetector.markForCheck();
      return;
    }

    const userId =
      this.resolveCurrentUserId() ??
      this.currentUserId ??
      3;

    const projectId =
      this.resolveProjectId() ??
      1;

    this.currentUserId = userId;

    const request: EnquiryRequest = {
      userId,
      projectId,
      userComment: description
    };

    this.isSubmittingTicket = true;
    this.changeDetector.markForCheck();

    console.log(
      'POST enquiry request:',
      request
    );

    const subscription = this.http
      .post<EnquiryResponse>(
        this.apiUrl,
        request
      )
      .pipe(
        map((response: unknown) =>
          this.extractSingleEnquiry(response)
        ),
        catchError((error: HttpErrorResponse) => {
          console.error(
            'Unable to submit enquiry.',
            error
          );

          this.ticketErrorMessage =
            this.getCreateErrorMessage(error);

          return of(null);
        }),
        finalize(() => {
          this.isSubmittingTicket = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe(
        (enquiry: EnquiryResponse | null) => {
          if (!enquiry) {
            return;
          }

          form.resetForm();

          this.newDescription = '';
          this.newTicketSubmitted = false;
          this.isRaiseModalOpen = false;
          this.activeTab = 'open';

          this.unlockBodyScroll();
          this.addCreatedEnquiry(enquiry);
        }
      );

    this.subscriptions.add(subscription);
  }

  submitReply(form: NgForm): void {
    this.replySubmitted = true;
    this.replyErrorMessage = '';

    const reply =
      this.replyText.trim();

    if (
      !this.selectedTicket ||
      !reply ||
      form.invalid
    ) {
      form.control.markAllAsTouched();
      this.changeDetector.markForCheck();
      return;
    }

    this.replyErrorMessage =
      'Student follow-up replies are not supported by the backend.';

    this.changeDetector.markForCheck();
  }

  getStatusClass(
    status: TicketStatus
  ): string {
    switch (status) {
      case 'Pending':
        return 'pending';

      case 'Answered':
        return 'success';

      case 'Closed':
        return 'danger';

      case 'In Progress':
      default:
        return 'warning';
    }
  }

  getInitials(name: string): string {
    if (!name?.trim()) {
      return 'NA';
    }

    const ignoredTitles = [
      'dr',
      'dr.',
      'mr',
      'mr.',
      'mrs',
      'mrs.',
      'ms',
      'ms.'
    ];

    const words = name
      .trim()
      .split(/\s+/)
      .filter(
        (word: string) =>
          !ignoredTitles.includes(
            word.toLowerCase()
          )
      );

    if (words.length === 0) {
      return 'NA';
    }

    if (words.length === 1) {
      return words[0]
        .slice(0, 2)
        .toUpperCase();
    }

    return (
      words[0].charAt(0) +
      words[words.length - 1].charAt(0)
    ).toUpperCase();
  }

  trackByTicketId(
    _index: number,
    ticket: SupportTicket
  ): string {
    return ticket.id;
  }

  trackByCommentId(
    _index: number,
    comment: TicketComment
  ): string {
    return comment.id;
  }

  @HostListener('document:keydown.escape')
  closeModalWithEscape(): void {
    if (
      this.isRaiseModalOpen &&
      !this.isSubmittingTicket
    ) {
      this.closeRaiseModal();
    }
  }

  private resolveFacultyNames(
    enquiries: EnquiryResponse[]
  ): void {
    if (enquiries.length === 0) {
      this.tickets = [];
      this.selectedTicket = null;

      this.changeDetector.markForCheck();
      return;
    }

    const facultyIds = Array.from(
      new Set(
        enquiries
          .map((enquiry: EnquiryResponse) =>
            Number(enquiry.facultyId)
          )
          .filter(
            (facultyId: number) =>
              Number.isFinite(facultyId) &&
              facultyId > 0
          )
      )
    );

    if (facultyIds.length === 0) {
      this.tickets = enquiries.map(
        (enquiry: EnquiryResponse) =>
          this.mapEnquiryToTicket(
            enquiry,
            'Faculty Guide'
          )
      );

      this.sortTickets();
      this.changeDetector.markForCheck();
      return;
    }

    const requests = facultyIds.map(
      (facultyId: number) =>
        this.loadUserSafely(
          facultyId,
          'Faculty'
        ).pipe(
          map((user: UserLookup) => ({
            facultyId,
            user
          }))
        )
    );

    const subscription = forkJoin(
      requests
    ).subscribe((results) => {
      const facultyNames =
        new Map<number, string>();

      for (const result of results) {
        facultyNames.set(
          result.facultyId,
          result.user.name
        );
      }

      this.tickets = enquiries.map(
        (enquiry: EnquiryResponse) =>
          this.mapEnquiryToTicket(
            enquiry,
            facultyNames.get(
              Number(enquiry.facultyId)
            ) ??
              `Faculty #${enquiry.facultyId}`
          )
      );

      this.sortTickets();
      this.changeDetector.markForCheck();
    });

    this.subscriptions.add(subscription);
  }

  private resolveSingleEnquiry(
    enquiry: EnquiryResponse
  ): void {
    const facultyId =
      Number(enquiry.facultyId);

    if (
      !Number.isFinite(facultyId) ||
      facultyId <= 0
    ) {
      this.applySelectedTicket(
        this.mapEnquiryToTicket(
          enquiry,
          'Faculty Guide'
        )
      );

      return;
    }

    const subscription = this.loadUserSafely(
      facultyId,
      'Faculty'
    ).subscribe((faculty: UserLookup) => {
      this.applySelectedTicket(
        this.mapEnquiryToTicket(
          enquiry,
          faculty.name
        )
      );
    });

    this.subscriptions.add(subscription);
  }

  private addCreatedEnquiry(
    enquiry: EnquiryResponse
  ): void {
    const facultyId =
      Number(enquiry.facultyId);

    if (
      !Number.isFinite(facultyId) ||
      facultyId <= 0
    ) {
      this.addTicket(
        this.mapEnquiryToTicket(
          enquiry,
          'Faculty Guide'
        )
      );

      return;
    }

    const subscription = this.loadUserSafely(
      facultyId,
      'Faculty'
    ).subscribe((faculty: UserLookup) => {
      this.addTicket(
        this.mapEnquiryToTicket(
          enquiry,
          faculty.name
        )
      );
    });

    this.subscriptions.add(subscription);
  }

  private loadUserSafely(
    userId: number,
    fallbackRole: string
  ): Observable<UserLookup> {
    return this.userService
      .getUserById(userId)
      .pipe(
        map((response: unknown) =>
          this.mapUserResponse(
            response,
            userId,
            fallbackRole
          )
        ),
        catchError(() =>
          of({
            userId,
            name: `${fallbackRole} #${userId}`,
            roleName: fallbackRole
          })
        )
      );
  }

  private addTicket(
    ticket: SupportTicket
  ): void {
    this.tickets = [
      ticket,
      ...this.tickets.filter(
        (existingTicket: SupportTicket) =>
          existingTicket.backendId !==
          ticket.backendId
      )
    ];

    this.sortTickets();
    this.changeDetector.markForCheck();
  }

  private applySelectedTicket(
    ticket: SupportTicket
  ): void {
    this.tickets = this.tickets.map(
      (existingTicket: SupportTicket) =>
        existingTicket.backendId ===
        ticket.backendId
          ? ticket
          : existingTicket
    );

    this.selectedTicket = ticket;
    this.changeDetector.markForCheck();
  }

  private mapEnquiryToTicket(
    enquiry: EnquiryResponse,
    facultyName: string
  ): SupportTicket {
    const parsedEnquiryId =
      Number(enquiry.enquiryId);

    const enquiryId =
      Number.isFinite(parsedEnquiryId)
        ? parsedEnquiryId
        : 0;

    const comments: TicketComment[] = [];

    if (enquiry.userComment?.trim()) {
      comments.push({
        id: `ENQUIRY-${enquiryId}-STUDENT`,
        author:
          this.currentUserName ||
          'Student',
        role: 'Student',
        date: this.formatDateTimeValue(
          enquiry.createdAt
        ),
        content: enquiry.userComment.trim()
      });
    }

    if (enquiry.facultyComment?.trim()) {
      comments.push({
        id: `ENQUIRY-${enquiryId}-FACULTY`,
        author:
          facultyName ||
          'Faculty Guide',
        role: 'Faculty',
        date: this.formatDateTimeValue(
          enquiry.repliedAt ??
          enquiry.createdAt
        ),
        content:
          enquiry.facultyComment.trim()
      });
    }

    return {
      id: `QRY-${String(enquiryId).padStart(
        3,
        '0'
      )}`,
      backendId: enquiryId,
      userId: Number(enquiry.userId),
      facultyId: Number(enquiry.facultyId),
      subject: this.createSubjectFromDescription(
        enquiry.userComment
      ),
      description:
        enquiry.userComment?.trim() ||
        'No description available.',
      status: this.mapEnquiryStatus(
        enquiry.enquiryStatus,
        enquiry.facultyComment
      ),
      created: this.formatDateValue(
        enquiry.createdAt
      ),
      updated: this.formatDateValue(
        enquiry.repliedAt ??
        enquiry.createdAt
      ),
      assignee:
        facultyName ||
        `Faculty #${enquiry.facultyId}`,
      comments
    };
  }

  private mapEnquiryStatus(
    status: string | null | undefined,
    facultyComment: string | null | undefined
  ): TicketStatus {
    const normalizedStatus = (status ?? '')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');

    if (
      normalizedStatus === 'CLOSED' ||
      normalizedStatus === 'RESOLVED'
    ) {
      return 'Closed';
    }

    if (
      normalizedStatus === 'ANSWERED' ||
      normalizedStatus === 'REPLIED' ||
      Boolean(facultyComment?.trim())
    ) {
      return 'Answered';
    }

    if (
      normalizedStatus === 'PENDING' ||
      normalizedStatus === 'OPEN'
    ) {
      return 'Pending';
    }

    return 'In Progress';
  }

  private extractEnquiryArray(
    response: unknown
  ): EnquiryResponse[] {
    if (Array.isArray(response)) {
      return response as EnquiryResponse[];
    }

    if (
      !response ||
      typeof response !== 'object'
    ) {
      return [];
    }

    const record =
      response as Record<string, unknown>;

    const possibleArrays = [
      record['data'],
      record['content'],
      record['enquiries'],
      record['body']
    ];

    for (const value of possibleArrays) {
      if (Array.isArray(value)) {
        return value as EnquiryResponse[];
      }
    }

    return [];
  }

  private extractSingleEnquiry(
    response: unknown
  ): EnquiryResponse | null {
    if (
      !response ||
      typeof response !== 'object'
    ) {
      return null;
    }

    const record =
      response as Record<string, unknown>;

    const source =
      record['data'] ??
      record['body'] ??
      record['enquiry'] ??
      response;

    if (
      !source ||
      typeof source !== 'object'
    ) {
      return null;
    }

    const enquiry =
      source as EnquiryResponse;

    if (
      !Number.isFinite(
        Number(enquiry.enquiryId)
      )
    ) {
      return null;
    }

    return enquiry;
  }

  private mapUserResponse(
    response: unknown,
    fallbackId: number,
    fallbackRole: string
  ): UserLookup {
    if (
      !response ||
      typeof response !== 'object'
    ) {
      return {
        userId: fallbackId,
        name: `${fallbackRole} #${fallbackId}`,
        roleName: fallbackRole
      };
    }

    const responseRecord =
      response as Record<string, unknown>;

    const data =
      responseRecord['data'];

    const source =
      data &&
      typeof data === 'object'
        ? data as Record<string, unknown>
        : responseRecord;

    const role =
      source['role'];

    const roleObject =
      role &&
      typeof role === 'object'
        ? role as Record<string, unknown>
        : null;

    return {
      userId:
        Number(
          source['userId'] ??
          source['id'] ??
          fallbackId
        ) || fallbackId,
      name: String(
        source['name'] ??
        source['fullName'] ??
        `${fallbackRole} #${fallbackId}`
      ),
      roleName: String(
        source['roleName'] ??
        roleObject?.['roleName'] ??
        fallbackRole
      )
    };
  }

  private sortTickets(): void {
    this.tickets = [...this.tickets].sort(
      (
        first: SupportTicket,
        second: SupportTicket
      ) =>
        second.backendId -
        first.backendId
    );
  }

  private resetNewTicketForm(): void {
    this.newDescription = '';
    this.newTicketSubmitted = false;
    this.ticketErrorMessage = '';
  }

  private resetReplyForm(): void {
    this.replyText = '';
    this.replySubmitted = false;
    this.replyErrorMessage = '';
  }

  private createSubjectFromDescription(
    description: string | null | undefined
  ): string {
    const normalizedDescription =
      (description ?? '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!normalizedDescription) {
      return 'Project Query';
    }

    const firstSentence =
      normalizedDescription
        .split(/[.!?]/)[0]
        .trim();

    const sourceText =
      firstSentence ||
      normalizedDescription;

    if (sourceText.length <= 60) {
      return sourceText;
    }

    return `${sourceText
      .slice(0, 57)
      .trim()}...`;
  }

  private resolveCurrentUserId(): number | null {
    const directKeys = [
      'userId',
      'currentUserId',
      'loggedInUserId',
      'studentId'
    ];

    for (const key of directKeys) {
      const userId =
        Number(this.readStorageValue(key));

      if (
        Number.isFinite(userId) &&
        userId > 0
      ) {
        return userId;
      }
    }

    const objectKeys = [
      'currentUser',
      'user',
      'authUser',
      'loggedInUser'
    ];

    for (const key of objectKeys) {
      const value =
        this.readStorageValue(key);

      if (!value) {
        continue;
      }

      try {
        const user =
          JSON.parse(value) as Record<string, unknown>;

        const userId = Number(
          user['userId'] ??
          user['id'] ??
          user['studentId']
        );

        if (
          Number.isFinite(userId) &&
          userId > 0
        ) {
          return userId;
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  private resolveCurrentUserName(): string {
    const directKeys = [
      'name',
      'fullName',
      'userName',
      'username'
    ];

    for (const key of directKeys) {
      const value =
        this.readStorageValue(key)?.trim();

      if (value) {
        return value;
      }
    }

    const objectKeys = [
      'currentUser',
      'user',
      'authUser',
      'loggedInUser'
    ];

    for (const key of objectKeys) {
      const value =
        this.readStorageValue(key);

      if (!value) {
        continue;
      }

      try {
        const user =
          JSON.parse(value) as Record<string, unknown>;

        const name = String(
          user['name'] ??
          user['fullName'] ??
          user['userName'] ??
          user['username'] ??
          ''
        ).trim();

        if (name) {
          return name;
        }
      } catch {
        continue;
      }
    }

    return 'Student';
  }

  private resolveProjectId(): number | null {
    const projectKeys = [
      'selectedProjectId',
      'projectId',
      'currentProjectId',
      'selectedProject',
      'currentProject',
      'project'
    ];

    for (const key of projectKeys) {
      const value = this.readStorageValue(key);
      if (!value) continue;

      try {
        if (value.startsWith('{')) {
          const parsed = JSON.parse(value);
          const id = Number(parsed['projectId'] ?? parsed['id']);
          if (Number.isFinite(id) && id > 0) return id;
        } else {
          const id = Number(value);
          if (Number.isFinite(id) && id > 0) return id;
        }
      } catch {
        continue;
      }
    }

    const historyProjectId = Number(history.state?.projectId ?? history.state?.id);
    if (Number.isFinite(historyProjectId) && historyProjectId > 0) {
      return historyProjectId;
    }

    return 1;
  }

  private resolveFacultyId(): number | null {
    const projectKeys = [
      'selectedProject',
      'currentProject',
      'project'
    ];

    for (const key of projectKeys) {
      const value =
        this.readStorageValue(key);

      if (!value) {
        continue;
      }

      try {
        const project =
          JSON.parse(value) as Record<string, unknown>;

        const facultyId = Number(
          project['facultyId'] ??
          project['facultyGuideId'] ??
          project['projectFacultyId'] ??
          project['guideId'] ??
          project['mentorId']
        );

        if (
          Number.isFinite(facultyId) &&
          facultyId > 0
        ) {
          return facultyId;
        }
      } catch {
        continue;
      }
    }

    const historyFacultyId =
      Number(
        history.state?.facultyId ??
        history.state?.facultyGuideId ??
        history.state?.projectFacultyId ??
        history.state?.guideId ??
        history.state?.mentorId
      );

    if (
      Number.isFinite(historyFacultyId) &&
      historyFacultyId > 0
    ) {
      return historyFacultyId;
    }

    const directKeys = [
      'selectedFacultyId',
      'projectFacultyId',
      'facultyGuideId',
      'guideId',
      'facultyId'
    ];

    for (const key of directKeys) {
      const facultyId =
        Number(this.readStorageValue(key));

      if (
        Number.isFinite(facultyId) &&
        facultyId > 0
      ) {
        return facultyId;
      }
    }

    return null;
  }

  private readStorageValue(
    key: string
  ): string | null {
    try {
      return (
        localStorage.getItem(key) ??
        sessionStorage.getItem(key)
      );
    } catch {
      return null;
    }
  }

  private formatDateValue(
    value: string | null | undefined
  ): string {
    if (!value) {
      return 'Not Available';
    }

    const date =
      new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat(
      'en-IN',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }
    ).format(date);
  }

  private formatDateTimeValue(
    value: string | null | undefined
  ): string {
    if (!value) {
      return 'Not Available';
    }

    const date =
      new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat(
      'en-IN',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }
    ).format(date);
  }

  private getLoadErrorMessage(
    error: HttpErrorResponse
  ): string {
    if (error.status === 0) {
      return 'Unable to connect to the backend service.';
    }

    if (error.status === 401) {
      return 'Please log in again.';
    }

    if (error.status === 403) {
      return 'You do not have permission to view enquiries.';
    }

    if (error.status === 404) {
      return 'The enquiry API endpoint was not found.';
    }

    return 'Unable to load your queries. Please try again.';
  }

  private getCreateErrorMessage(
    error: HttpErrorResponse
  ): string {
    const backendMessage =
      this.extractBackendMessage(error);

    if (backendMessage) {
      return backendMessage;
    }

    if (error.status === 0) {
      return 'Unable to connect to the backend on port 8081.';
    }

    if (error.status === 400) {
      return 'The enquiry data is invalid.';
    }

    if (error.status === 401) {
      return 'Please log in again.';
    }

    if (error.status === 403) {
      return 'You do not have permission to submit an enquiry.';
    }

    if (error.status === 404) {
      return 'The enquiry POST endpoint was not found.';
    }

    if (error.status >= 500) {
      return 'The backend could not save the enquiry.';
    }

    return 'Unable to submit your query. Please try again.';
  }

  private extractBackendMessage(
    error: HttpErrorResponse
  ): string {
    if (typeof error.error === 'string') {
      return error.error.trim();
    }

    if (
      error.error &&
      typeof error.error === 'object'
    ) {
      const errorRecord =
        error.error as Record<string, unknown>;

      const message =
        errorRecord['message'] ??
        errorRecord['error'];

      if (typeof message === 'string') {
        return message.trim();
      }
    }

    return '';
  }

  private lockBodyScroll(): void {
    document.body.style.overflow = 'hidden';
  }

  private unlockBodyScroll(): void {
    document.body.style.overflow = '';
  }

  private scrollPageToTop(): void {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }
}