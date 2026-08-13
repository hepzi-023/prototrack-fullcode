import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  catchError,
  finalize,
  forkJoin,
  map,
  Observable,
  of,
  Subscription,
  switchMap,
  throwError
} from 'rxjs';

import {
  ProjectStageDto,
  ProjectTeamDto,
  StageMasterDto
} from '../../../../core/models/project';

import {
  DocumentResponse,
  FacultyReviewResponse
} from '../../../../core/models/faculty';

import {
  ProjectService
} from '../../../../core/services/project.service';

import {
  FacultyService
} from '../../../../core/services/faculty.service';

export type StageTrackerTab =
  | 'timeline-info'
  | 'submission'
  | 'history';

export interface StageTimelineItem {
  number: number;
  name: string;
  status: string;
  summary?: string;
  startDate?: string;
  endDate?: string;
  daysRemaining?: number | string;
  tasks?: string[];
  projectStageId?: number;
  stageId?: number;
  versionNo?: number;
  submissionStatus?: string;
}

export interface ResolvedStageTimelineItem {
  number: number;
  name: string;
  status: string;
  summary: string;
  startDate: string;
  endDate: string;
  daysRemaining: number | string;
  tasks: string[];
  projectStageId?: number;
  stageId?: number;
  versionNo?: number;
  submissionStatus?: string;
}

export interface UploadedStageFile {
  id: number;
  name: string;
  size: number;
  sizeLabel: string;
  type: string;
  file: File;
}

export interface SubmissionHistoryFile {
  id?: number | string;
  name: string;
  size: string;
}

export interface SubmissionHistoryItem {
  id: number | string;
  stageNumber?: number;
  version: number | string;
  submittedOn: string;
  status: string;
  files: SubmissionHistoryFile[];
  facultyRemarks?: string;
  reviewedOn?: string;
}

export interface StageSubmissionPayload {
  stageNumber: number;
  files: UploadedStageFile[];
}

interface BackendStageMaster {
  stageId?: number;
  stageNo?: number;
  stageName?: string;
  description?: string;
}

interface BackendStageShape {
  stageId?: number;
  stageMaster?: BackendStageMaster;
}

interface BackendProjectShape {
  createdAt?: string;
}

@Component({
  selector: 'app-stage-tracker',
  standalone: true,
  imports: [],
  templateUrl: './stage-tracker.components.html',
  styleUrl: './stage-tracker.components.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StageTrackerComponent
  implements OnInit, OnChanges, OnDestroy {

  @ViewChild('stageFileInput')
  stageFileInput?: ElementRef<HTMLInputElement>;

  @Input()
  initialStageNumber = 1;

  @Input()
  selectedStageNumber = 1;

  @Input()
  projectName = '';

  @Input()
  projectId: number | null = null;

  @Input()
  stages: StageTimelineItem[] = [];

  @Input()
  versionHistory: SubmissionHistoryItem[] = [];

  @Output()
  backToProject = new EventEmitter<void>();

  @Output()
  stageChanged = new EventEmitter<number>();

  @Output()
  workSubmitted =
    new EventEmitter<StageSubmissionPayload>();

  activeTab: StageTrackerTab =
    'timeline-info';

  submissionStatus =
    'Not Submitted';

  fileErrorMessage = '';
  loadErrorMessage = '';

  uploadedFiles:
    UploadedStageFile[] = [];

  isLoading = false;
  isLoadingHistory = false;
  isSubmitting = false;

  private nextFileId = 1;

  private resolvedProjectId:
    number | null = null;

  private backendProject:
    ProjectTeamDto | null = null;

  private backendStages:
    ProjectStageDto[] = [];

  private stageMasters:
    StageMasterDto[] = [];

  private readonly subscriptions =
    new Subscription();

  constructor(
    private readonly route:
      ActivatedRoute,

    private readonly http:
      HttpClient,

    private readonly projectService:
      ProjectService,

    private readonly facultyService:
      FacultyService,

    private readonly changeDetector:
      ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadProjectContext();
  }

  ngOnChanges(
    changes: SimpleChanges
  ): void {
    if (
      changes['selectedStageNumber'] ||
      changes['initialStageNumber'] ||
      changes['stages']
    ) {
      this.resolveSelectedStage();
    }

    if (
      changes['projectId'] &&
      !changes['projectId'].firstChange
    ) {
      this.loadProjectContext();
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get displayStages():
    ResolvedStageTimelineItem[] {
    return [...this.stages]
      .sort(
        (first, second) =>
          Number(first.number) -
          Number(second.number)
      )
      .map(stage => ({
        number: stage.number,
        name: stage.name,
        status: stage.status,
        summary: stage.summary || '',
        startDate:
          stage.startDate ||
          'Not Scheduled',
        endDate:
          stage.endDate ||
          'Not Scheduled',
        daysRemaining:
          stage.daysRemaining ??
          'Not Scheduled',
        tasks: stage.tasks || [],
        projectStageId:
          stage.projectStageId,
        stageId:
          stage.stageId,
        versionNo:
          stage.versionNo,
        submissionStatus:
          stage.submissionStatus
      }));
  }

  get selectedStage():
    ResolvedStageTimelineItem {
    const selected =
      this.displayStages.find(
        stage =>
          stage.number ===
          this.selectedStageNumber
      );

    if (selected) {
      return selected;
    }

    const current =
      this.displayStages.find(
        stage =>
          this.isCurrent(stage.status)
      );

    if (current) {
      return current;
    }

    if (this.displayStages.length > 0) {
      return this.displayStages[0];
    }

    return {
      number: 0,
      name: 'No stage available',
      status: 'locked',
      summary: '',
      startDate: 'Not Scheduled',
      endDate: 'Not Scheduled',
      daysRemaining: 'Not Scheduled',
      tasks: []
    };
  }

  get selectedStageHistory():
    SubmissionHistoryItem[] {
    return this.versionHistory
      .filter(
        history =>
          history.stageNumber ===
            undefined ||
          history.stageNumber ===
            this.selectedStageNumber
      )
      .sort(
        (first, second) =>
          this.getNumericVersion(
            second.version
          ) -
          this.getNumericVersion(
            first.version
          )
      );
  }

  get isSubmissionAllowed(): boolean {
    const backendStage =
      this.findSelectedBackendStage();

    return (
      this.isCurrent(
        this.selectedStage.status
      ) &&
      backendStage?.currentStage ===
        true &&
      Number(
        backendStage?.projectStageId
      ) > 0 &&
      !this.isSubmitting
    );
  }

  goBack(): void {
    this.backToProject.emit();
  }

  switchStageTab(
    tab: StageTrackerTab
  ): void {
    this.activeTab = tab;

    if (tab === 'submission') {
      this.submissionStatus =
        this.getSubmissionStatusForStage(
          this.selectedStageNumber
        );
    }

    if (tab === 'history') {
      this.loadSelectedStageHistory();
    }

    this.changeDetector.markForCheck();
  }

  selectStage(
    stageNumber: number
  ): void {
    const stageExists =
      this.displayStages.some(
        stage =>
          stage.number === stageNumber
      );

    if (!stageExists) {
      return;
    }

    this.selectedStageNumber =
      stageNumber;

    this.fileErrorMessage = '';

    this.submissionStatus =
      this.getSubmissionStatusForStage(
        stageNumber
      );

    this.stageChanged.emit(stageNumber);

    if (this.activeTab === 'history') {
      this.loadSelectedStageHistory();
    }

    this.changeDetector.markForCheck();
  }

  retryLoad(): void {
    this.loadProjectContext();
  }

  openFileBrowser(): void {
    this.fileErrorMessage = '';

    if (!this.isSubmissionAllowed) {
      this.fileErrorMessage =
        'Document upload is available only for the current active stage.';

      this.changeDetector.markForCheck();
      return;
    }

    const input =
      this.stageFileInput?.nativeElement;

    if (!input) {
      this.fileErrorMessage =
        'File selector is unavailable. Please refresh the page.';

      this.changeDetector.markForCheck();
      return;
    }

    input.click();
  }

  onFilesSelected(

input: HTMLInputElement

): void {

this.processSelectedFiles(input);

}

  addSelectedFiles(): void {
    const input =
      this.stageFileInput?.nativeElement;

    if (!input) {
      this.fileErrorMessage =
        'File selector is unavailable.';

      this.changeDetector.markForCheck();
      return;
    }

    this.processSelectedFiles(input);
  }

  removeUploadedFile(
    fileId: number
  ): void {
    this.uploadedFiles =
      this.uploadedFiles.filter(
        file =>
          file.id !== fileId
      );

    this.fileErrorMessage = '';

    this.changeDetector.markForCheck();
  }

  resetSubmissionForm(): void {
    this.uploadedFiles = [];
    this.fileErrorMessage = '';

    this.submissionStatus =
      this.getSubmissionStatusForStage(
        this.selectedStageNumber
      );

    if (this.stageFileInput) {
      this.stageFileInput
        .nativeElement
        .value = '';
    }

    this.changeDetector.markForCheck();
  }

  submitStageWork(): void {
    this.fileErrorMessage = '';

    if (this.isSubmitting) {
      return;
    }

    if (!this.isSubmissionAllowed) {
      this.fileErrorMessage =
        'Submission is allowed only for the active stage.';

      this.changeDetector.markForCheck();
      return;
    }

    if (
      this.uploadedFiles.length === 0
    ) {
      this.fileErrorMessage =
        'Add at least one file before submitting.';

      this.changeDetector.markForCheck();
      return;
    }

    const uploadedBy =
      this.resolveCurrentUserId();

    if (uploadedBy === null) {
      this.fileErrorMessage =
        'Logged-in user information is unavailable. Please log in again.';

      this.changeDetector.markForCheck();
      return;
    }

    const selectedFiles = [
      ...this.uploadedFiles
    ];

    /*
     * The backend requires a description.
     * Submission Remarks was removed, so the
     * description is generated automatically.
     */
    const submissionDescription =
      `Stage ${this.selectedStage.number}: ` +
      `${this.selectedStage.name} submission`;

    this.isSubmitting = true;

    this.submissionStatus =
      'Preparing Submission';

    const subscription =
      this.resolveSelectedProjectStage()
        .pipe(
          switchMap(projectStage => {
            const projectStageId =
              Number(
                projectStage
                  .projectStageId
              );

            if (
              !Number.isFinite(
                projectStageId
              ) ||
              projectStageId <= 0
            ) {
              return throwError(
                () =>
                  new Error(
                    'Project stage ID is unavailable.'
                  )
              );
            }

            this.submissionStatus =
              'Uploading Documents';

            const uploadRequests =
              selectedFiles.map(file =>
                this.uploadStageDocumentDirectly(
                  projectStageId,
                  uploadedBy,
                  file,
                  submissionDescription
                )
              );

            return forkJoin(
              uploadRequests
            ).pipe(
              switchMap(() => {
                this.submissionStatus =
                  'Saving Submission';

                const updatedStage:
                  ProjectStageDto = {
                    ...projectStage,

                    submissionStatus:
                      'SUBMITTED',

                    submittedBy:
                      uploadedBy,

                    submittedOn:
                      new Date()
                        .toISOString(),

                    remarks:
                      submissionDescription,

                    versionNo:
                      Math.max(
                        1,
                        Number(
                          projectStage
                            .versionNo
                        ) || 1
                      )
                  };

                return this.projectService
                  .updateProjectStage(
                    projectStageId,
                    updatedStage
                  );
              }),

              switchMap(updatedStage =>
                this.projectService
                  .getProjectStageById(
                    projectStageId
                  )
                  .pipe(
                    catchError(error => {
                      console.warn(
                        'Submission saved but stage refresh failed.',
                        error
                      );

                      return of(
                        updatedStage
                      );
                    })
                  )
              )
            );
          }),

          finalize(() => {
            this.isSubmitting = false;

            this.changeDetector
              .markForCheck();
          })
        )
        .subscribe({
          next: savedStage => {
            this.updateLocalBackendStage(
              savedStage
            );

            this.submissionStatus =
              'Submitted for Review';

            this.workSubmitted.emit({
              stageNumber:
                this.selectedStageNumber,

              files:
                selectedFiles
            });

            this.uploadedFiles = [];
            this.fileErrorMessage = '';

            if (this.stageFileInput) {
              this.stageFileInput
                .nativeElement
                .value = '';
            }

            this.activeTab = 'history';

            this.loadSelectedStageHistory(
              true
            );

            this.changeDetector
              .markForCheck();
          },

          error: error => {
            console.error(
              'Stage submission failed.',
              error
            );

            this.submissionStatus =
              'Submission Failed';

            this.fileErrorMessage =
              this.getUploadErrorMessage(
                error
              );

            this.changeDetector
              .markForCheck();
          }
        });

    this.subscriptions.add(
      subscription
    );
  }

  loadSelectedStageHistory(
    forceRefresh = false
  ): void {
    const existingStage =
      this.findSelectedBackendStage();

    if (
      !existingStage?.projectStageId
    ) {
      this.versionHistory =
        this.versionHistory.filter(
          history =>
            history.stageNumber !==
            this.selectedStageNumber
        );

      this.changeDetector.markForCheck();
      return;
    }

    const projectStageId =
      Number(
        existingStage.projectStageId
      );

    this.isLoadingHistory = true;

    const stageRequest:
      Observable<ProjectStageDto> =
      forceRefresh
        ? this.projectService
            .getProjectStageById(
              projectStageId
            )
            .pipe(
              catchError(error => {
                console.warn(
                  'Unable to refresh project stage.',
                  error
                );

                return of(existingStage);
              })
            )
        : of(existingStage);

    const subscription =
      stageRequest
        .pipe(
          switchMap(refreshedStage =>
            forkJoin({
              stage:
                of(refreshedStage),

              documents:
                this.facultyService
                  .getDocumentsByProjectStageId(
                    projectStageId
                  )
                  .pipe(
                    map(response =>
                      this.extractArray<DocumentResponse>(
                        response
                      )
                    ),

                    catchError(error => {
                      console.warn(
                        'Unable to load documents.',
                        error
                      );

                      return of(
                        [] as
                          DocumentResponse[]
                      );
                    })
                  ),

              reviews:
                this.facultyService
                  .getReviewsByProjectStageId(
                    projectStageId
                  )
                  .pipe(
                    map(response =>
                      this.extractArray<FacultyReviewResponse>(
                        response
                      )
                    ),

                    catchError(error => {
                      console.warn(
                        'Unable to load faculty reviews.',
                        error
                      );

                      return of(
                        [] as
                          FacultyReviewResponse[]
                      );
                    })
                  )
            })
          ),

          finalize(() => {
            this.isLoadingHistory = false;

            this.changeDetector
              .markForCheck();
          })
        )
        .subscribe({
          next: result => {
            this.backendStages =
              this.mergeBackendStage(
                this.backendStages,
                result.stage
              );

            const historyForOtherStages =
              this.versionHistory.filter(
                history =>
                  history.stageNumber !==
                  this.selectedStageNumber
              );

            const backendHistory =
              this.mapVersionHistory(
                result.stage,
                result.documents,
                result.reviews
              );

            this.versionHistory = [
              ...historyForOtherStages,
              ...backendHistory
            ];

            this.submissionStatus =
              this.getHistoryStatusLabel(
                result.stage
                  .submissionStatus
              );

            this.changeDetector
              .markForCheck();
          },

          error: error => {
            console.error(
              'Unable to load version history.',
              error
            );

            this.fileErrorMessage =
              'Unable to load submission history.';

            this.changeDetector
              .markForCheck();
          }
        });

    this.subscriptions.add(
      subscription
    );
  }

  isCompleted(
    status: string | null | undefined
  ): boolean {
    return (
      this.normalizeStatus(status) ===
      'completed'
    );
  }

  isCurrent(
    status: string | null | undefined
  ): boolean {
    const normalized =
      this.normalizeStatus(status);

    return [
      'in-progress',
      'current',
      'active'
    ].includes(normalized);
  }

  isLocked(
    status: string | null | undefined
  ): boolean {
    return (
      !this.isCompleted(status) &&
      !this.isCurrent(status)
    );
  }

  getStatusLabel(
    status: string | null | undefined
  ): string {
    if (this.isCompleted(status)) {
      return 'Completed';
    }

    if (this.isCurrent(status)) {
      return 'In Progress';
    }

    return 'Locked';
  }

  getDaysRemainingLabel(
    value:
      number |
      string |
      null |
      undefined
  ): string {
    if (typeof value === 'number') {
      if (value === 0) {
        return 'Completed';
      }

      if (value === 1) {
        return '1 Day';
      }

      return `${value} Days`;
    }

    return value || 'Not Available';
  }

  getVersionLabel(
    version: number | string
  ): string {
    return String(version)
      .trim()
      .replace(
        /^version\s*/i,
        ''
      );
  }

  getHistoryStatusLabel(
    status: string | null | undefined
  ): string {
    const normalized =
      this.normalizeBackendStatus(
        status
      );

    if (normalized === 'approved') {
      return 'Approved';
    }

    if (normalized === 'rejected') {
      return 'Rejected';
    }

    if (
      normalized ===
      'rework-required'
    ) {
      return 'Rework Required';
    }

    if (
      [
        'submitted',
        'under-review',
        'pending',
        'draft',
        'in-progress'
      ].includes(normalized)
    ) {
      return 'Under Review';
    }

    if (
      normalized === 'not-started' ||
      normalized === 'not-submitted'
    ) {
      return 'Not Submitted';
    }

    return status || 'Unknown';
  }

  getHistoryStatusClass(
    status: string | null | undefined
  ): string {
    const normalized =
      this.normalizeBackendStatus(
        status
      );

    if (normalized === 'approved') {
      return 'history-status approved';
    }

    if (
      normalized === 'rejected' ||
      normalized ===
        'rework-required'
    ) {
      return 'history-status rejected';
    }

    return 'history-status under-review';
  }

  getFileIconClass(
    fileName: string
  ): string {
    const extension =
      this.getFileExtension(fileName);

    if (extension === 'pdf') {
      return 'file-icon pdf';
    }

    if (
      extension === 'doc' ||
      extension === 'docx'
    ) {
      return 'file-icon word';
    }

    if (
      extension === 'ppt' ||
      extension === 'pptx'
    ) {
      return 'file-icon presentation';
    }

    if (
      [
        'png',
        'jpg',
        'jpeg',
        'webp'
      ].includes(extension)
    ) {
      return 'file-icon image';
    }

    if (
      extension === 'zip' ||
      extension === 'rar'
    ) {
      return 'file-icon archive';
    }

    return 'file-icon generic';
  }

  private processSelectedFiles(
    input: HTMLInputElement
  ): void {
    this.fileErrorMessage = '';

    if (
      !input.files ||
      input.files.length === 0
    ) {
      return;
    }

    const maximumFileSize =
      10 * 1024 * 1024;

    const allowedExtensions = [
      'pdf',
      'doc',
      'docx',
      'ppt',
      'pptx',
      'png',
      'jpg',
      'jpeg',
      'webp',
      'zip',
      'rar'
    ];

    const acceptedFiles:
      UploadedStageFile[] = [];

    const errors: string[] = [];

    for (
      const browserFile of
      Array.from(input.files)
    ) {
      const extension =
        this.getFileExtension(
          browserFile.name
        );

      if (
        !allowedExtensions.includes(
          extension
        )
      ) {
        errors.push(
          `${browserFile.name}: unsupported file type.`
        );

        continue;
      }

      if (
        browserFile.size >
        maximumFileSize
      ) {
        errors.push(
          `${browserFile.name}: file exceeds 10 MB.`
        );

        continue;
      }

      const duplicate = [
        ...this.uploadedFiles,
        ...acceptedFiles
      ].some(
        existingFile =>
          existingFile.name
            .toLowerCase() ===
            browserFile.name
              .toLowerCase() &&
          existingFile.size ===
            browserFile.size
      );

      if (duplicate) {
        errors.push(
          `${browserFile.name}: file is already selected.`
        );

        continue;
      }

      acceptedFiles.push({
        id: this.nextFileId++,
        name: browserFile.name,
        size: browserFile.size,
        sizeLabel:
          this.formatFileSize(
            browserFile.size
          ),
        type: extension,
        file: browserFile
      });
    }

    this.uploadedFiles = [
      ...this.uploadedFiles,
      ...acceptedFiles
    ];

    this.fileErrorMessage =
      errors.join(' ');

    input.value = '';

    this.changeDetector.markForCheck();
  }

  private uploadStageDocumentDirectly(
  projectStageId: number,
  uploadedBy: number,
  uploadedFile: UploadedStageFile,
  description: string
): Observable<string> {
  const formData = new FormData();

  formData.append(
    'projectStageId',
    String(projectStageId)
  );

  formData.append(
    'uploadedBy',
    String(uploadedBy)
  );

  formData.append(
    'file',
    uploadedFile.file,
    uploadedFile.name
  );

    formData.append(
      'description',
      description
    );

    return this.projectService.uploadDocument(formData);
  }

  private loadProjectContext(): void {
    const resolvedProjectId =
      this.resolveProjectId();

    if (resolvedProjectId !== null) {
      this.resolvedProjectId =
        resolvedProjectId;

      this.loadProjectAndStages(
        resolvedProjectId
      );

      return;
    }

    this.findAvailableProject();
  }

  private findAvailableProject(): void {
    this.isLoading = true;
    this.loadErrorMessage = '';

    const subscription =
      this.projectService
        .getAllProjects()
        .pipe(
          map(response =>
            this.extractArray<ProjectTeamDto>(
              response
            )
          ),

          catchError(error => {
            console.error(
              'Unable to load projects.',
              error
            );

            this.loadErrorMessage =
              'Unable to determine the current project.';

            return of(
              [] as ProjectTeamDto[]
            );
          }),

          finalize(() => {
            this.isLoading = false;

            this.changeDetector
              .markForCheck();
          })
        )
        .subscribe(projects => {
          const selectedProject =
            this.selectAvailableProject(
              projects
            );

          const selectedProjectId =
            Number(
              selectedProject?.projectId
            );

          if (
            !selectedProject ||
            !Number.isFinite(
              selectedProjectId
            ) ||
            selectedProjectId <= 0
          ) {
            this.loadErrorMessage =
              'No ongoing project was found.';

            this.changeDetector
              .markForCheck();

            return;
          }

          this.backendProject =
            selectedProject;

          this.resolvedProjectId =
            selectedProjectId;

          this.projectName =
            selectedProject.projectName ||
            this.projectName;

          this.loadProjectAndStages(
            selectedProjectId
          );
        });

    this.subscriptions.add(
      subscription
    );
  }

  private loadProjectAndStages(
    projectId: number
  ): void {
    this.isLoading = true;
    this.loadErrorMessage = '';

    const subscription =
      forkJoin({
        project:
          this.projectService
            .getProjectById(projectId)
            .pipe(
              catchError(error => {
                console.warn(
                  'Unable to load project details.',
                  error
                );

                return of(
                  this.backendProject
                );
              })
            ),

        projectStages:
          this.projectService
            .getAllProjectStages()
            .pipe(
              map(response => {
                const allStages =
                  this.extractArray<ProjectStageDto>(
                    response
                  );

                return allStages.filter(
                  stage =>
                    Number(
                      stage.projectId
                    ) === projectId
                );
              }),

              catchError(error => {
                console.error(
                  'Unable to load project stages.',
                  error
                );

                return of(
                  [] as ProjectStageDto[]
                );
              })
            ),

        stageMasters:
          this.projectService
            .getAllStageMasters()
            .pipe(
              map(response =>
                this.extractArray<StageMasterDto>(
                  response
                )
              ),

              catchError(error => {
                console.error(
                  'Unable to load stage masters.',
                  error
                );

                return of(
                  [] as StageMasterDto[]
                );
              })
            )
      })
        .pipe(
          finalize(() => {
            this.isLoading = false;

            this.changeDetector
              .markForCheck();
          })
        )
        .subscribe({
          next: result => {
            if (result.project) {
              this.backendProject =
                result.project;

              this.projectName =
                result.project
                  .projectName ||
                this.projectName;
            }

            this.backendStages =
              result.projectStages;

            this.stageMasters =
              this.resolveStageMasters(
                result.stageMasters,
                result.projectStages
              );

            this.applyBackendStages();
            this.resolveSelectedStage();

            this.submissionStatus =
              this.getSubmissionStatusForStage(
                this.selectedStageNumber
              );

            if (
              this.activeTab === 'history'
            ) {
              this.loadSelectedStageHistory();
            }

            this.changeDetector
              .markForCheck();
          },

          error: error => {
            console.error(
              'Unable to load Stage Tracker data.',
              error
            );

            this.loadErrorMessage =
              'Unable to load project stage information.';

            this.resolveSelectedStage();

            this.changeDetector
              .markForCheck();
          }
        });

    this.subscriptions.add(
      subscription
    );
  }

  private applyBackendStages(): void {
    const effectiveStageMasters =
      this.resolveStageMasters(
        this.stageMasters,
        this.backendStages
      );

    if (
      effectiveStageMasters.length === 0
    ) {
      /*
       * Do not erase stages supplied by the parent
       * when a backend request returns no data.
       */
      this.resolveSelectedStage();

      this.changeDetector
        .markForCheck();

      return;
    }

    this.stageMasters =
      effectiveStageMasters;

    this.stages =
      effectiveStageMasters
        .sort(
          (first, second) =>
            Number(first.stageNo) -
            Number(second.stageNo)
        )
        .map(
          (stageMaster, index) => {
            const projectStage =
              this.findLatestStageVersion(
                this.backendStages,
                Number(
                  stageMaster.stageId
                )
              );

            const stageStatus =
              this.mapStageStatus(
                projectStage
              );

            return {
              number:
                Number(
                  stageMaster.stageNo
                ),

              name:
                stageMaster.stageName,

              status:
                stageStatus,

              summary:
                stageMaster.description ||
                '',

              startDate:
                index === 0
                  ? this.formatDisplayDate(
                      this.getProjectCreatedAt()
                    )
                  : this.formatDisplayDate(
                      projectStage
                        ?.createdAt
                    ),

              endDate:
                this.formatDisplayDate(
                  projectStage
                    ?.stageDeadline
                ),

              daysRemaining:
                stageStatus ===
                  'completed'
                  ? 0
                  : projectStage
                        ?.stageDeadline
                    ? this
                        .calculateDaysRemaining(
                          projectStage
                            .stageDeadline
                        )
                    : stageStatus ===
                        'locked'
                      ? 'Locked'
                      : 'Not Scheduled',

              tasks: [],

              projectStageId:
                projectStage
                  ?.projectStageId,

              stageId:
                Number(
                  stageMaster.stageId
                ),

              versionNo:
                projectStage
                  ?.versionNo,

              submissionStatus:
                projectStage
                  ?.submissionStatus
            };
          }
        );

    this.changeDetector.markForCheck();
  }

  private resolveStageMasters(
    stageMasters: StageMasterDto[],
    projectStages: ProjectStageDto[]
  ): StageMasterDto[] {
    const validStageMasters =
      stageMasters.filter(
        stageMaster =>
          Number.isFinite(
            Number(
              stageMaster.stageId
            )
          ) &&
          Number(
            stageMaster.stageId
          ) > 0 &&
          Number.isFinite(
            Number(
              stageMaster.stageNo
            )
          ) &&
          Number(
            stageMaster.stageNo
          ) > 0 &&
          Boolean(
            stageMaster.stageName
          )
      );

    if (
      validStageMasters.length > 0
    ) {
      return [
        ...validStageMasters
      ];
    }

    const uniqueStageMasters =
      new Map<
        number,
        StageMasterDto
      >();

    for (
      const projectStage of
      projectStages
    ) {
      const backendStage =
        projectStage as unknown as
          BackendStageShape;

      const nestedStageMaster =
        backendStage.stageMaster;

      const stageId =
        Number(
          nestedStageMaster?.stageId
        );

      const stageNumber =
        Number(
          nestedStageMaster?.stageNo
        );

      const stageName =
        String(
          nestedStageMaster
            ?.stageName ??
          ''
        ).trim();

      if (
        !Number.isFinite(stageId) ||
        stageId <= 0 ||
        !Number.isFinite(
          stageNumber
        ) ||
        stageNumber <= 0 ||
        !stageName
      ) {
        continue;
      }

      uniqueStageMasters.set(
        stageId,
        {
          stageId,
          stageNo:
            stageNumber,
          stageName,
          description:
            String(
              nestedStageMaster
                ?.description ??
              ''
            )
        }
      );
    }

    return Array.from(
      uniqueStageMasters.values()
    );
  }

  private resolveSelectedProjectStage():
    Observable<ProjectStageDto> {
    const selectedBackendStage =
      this.findSelectedBackendStage();

    if (selectedBackendStage) {
      return of(
        selectedBackendStage
      );
    }

    return throwError(
      () =>
        new Error(
          `Backend stage record was not found for stage ${this.selectedStageNumber}.`
        )
    );
  }

  private findSelectedBackendStage():
    ProjectStageDto | undefined {
    const selected =
      this.selectedStage;

    if (selected.projectStageId) {
      const exact =
        this.backendStages.find(
          stage =>
            Number(
              stage.projectStageId
            ) ===
            Number(
              selected.projectStageId
            )
        );

      if (exact) {
        return exact;
      }
    }

    return this.findLatestStageVersion(
      this.backendStages,
      selected.stageId
    );
  }

  private findLatestStageVersion(
    projectStages: ProjectStageDto[],
    stageId:
      number |
      null |
      undefined
  ): ProjectStageDto | undefined {
    if (
      stageId === null ||
      stageId === undefined
    ) {
      return undefined;
    }

    return projectStages
      .filter(
        stage =>
          this.getBackendStageId(
            stage
          ) === Number(stageId)
      )
      .sort(
        (first, second) =>
          Number(
            second.versionNo
          ) -
          Number(
            first.versionNo
          )
      )[0];
  }

  private mapStageStatus(
    stage: ProjectStageDto | undefined
  ): string {
    if (!stage) {
      return 'locked';
    }

    const normalized =
      this.normalizeBackendStatus(
        stage.submissionStatus
      );

    if (
      normalized === 'approved' ||
      normalized === 'completed'
    ) {
      return 'completed';
    }

    if (
      stage.currentStage === true ||
      [
        'in-progress',
        'pending',
        'submitted',
        'under-review',
        'rejected',
        'rework-required'
      ].includes(normalized)
    ) {
      return 'in-progress';
    }

    return 'locked';
  }

  private mapVersionHistory(
    projectStage: ProjectStageDto,
    documents: DocumentResponse[],
    reviews: FacultyReviewResponse[]
  ): SubmissionHistoryItem[] {
    const documentsByVersion =
      new Map<
        number,
        DocumentResponse[]
      >();

    for (const document of documents) {
      const versionNumber =
        Math.max(
          1,
          Number(document.versionNo) ||
          1
        );

      const existingDocuments =
        documentsByVersion.get(
          versionNumber
        ) || [];

      documentsByVersion.set(
        versionNumber,
        [
          ...existingDocuments,
          document
        ]
      );
    }

    return Array.from(
      documentsByVersion.entries()
    )
      .sort(
        (
          [firstVersion],
          [secondVersion]
        ) =>
          secondVersion -
          firstVersion
      )
      .map(
        (
          [
            versionNumber,
            versionDocuments
          ]
        ) => {
          const documentIds =
            versionDocuments.map(
              document =>
                Number(
                  document.documentId
                )
            );

          const latestReview =
            reviews
              .filter(review =>
                documentIds.includes(
                  Number(
                    review.documentId
                  )
                )
              )
              .sort(
                (first, second) =>
                  this.getDateValue(
                    second.reviewedOn
                  ) -
                  this.getDateValue(
                    first.reviewedOn
                  )
              )[0];

          const latestDocument =
            [...versionDocuments]
              .sort(
                (first, second) =>
                  this.getDateValue(
                    second.uploadedAt
                  ) -
                  this.getDateValue(
                    first.uploadedAt
                  )
              )[0];

          return {
            id:
              `${projectStage.projectStageId}-${versionNumber}`,

            stageNumber:
              this.getBackendStageNumber(
                projectStage
              ),

            version:
              versionNumber,

            submittedOn:
              this.formatDateTime(
                latestDocument
                  ?.uploadedAt ??
                projectStage
                  .submittedOn
              ),

            status:
              latestReview
                ?.reviewStatus ??
              projectStage
                .submissionStatus ??
              'Submitted',

            files:
              versionDocuments.map(
                document => ({
                  id:
                    document.documentId,

                  name:
                    document
                      .originalFileName ||
                    document.fileName ||
                    document.title ||
                    'Uploaded document',

                  size:
                    this.formatFileSize(
                      Number(
                        document.fileSize
                      ) || 0
                    )
                })
              ),

            facultyRemarks:
              latestReview
                ?.reviewComment,

            reviewedOn:
              latestReview?.reviewedOn
                ? this.formatDateTime(
                    latestReview
                      .reviewedOn
                  )
                : undefined
          };
        }
      );
  }

  private updateLocalBackendStage(
    updatedStage: ProjectStageDto
  ): void {
    this.backendStages =
      this.mergeBackendStage(
        this.backendStages,
        updatedStage
      );

    this.applyBackendStages();
  }

  private mergeBackendStage(
    stages: ProjectStageDto[],
    updatedStage: ProjectStageDto
  ): ProjectStageDto[] {
    const updatedStageId =
      Number(
        updatedStage.projectStageId
      );

    const exists =
      stages.some(
        stage =>
          Number(
            stage.projectStageId
          ) === updatedStageId
      );

    if (!exists) {
      return [
        ...stages,
        updatedStage
      ];
    }

    return stages.map(stage =>
      Number(
        stage.projectStageId
      ) === updatedStageId
        ? updatedStage
        : stage
    );
  }

  private getBackendStageId(
    stage: ProjectStageDto
  ): number {
    const backendStage =
      stage as unknown as
        BackendStageShape;

    return Number(
      backendStage
        .stageMaster?.stageId ??
      backendStage.stageId ??
      0
    );
  }

  private getBackendStageNumber(
    stage: ProjectStageDto
  ): number {
    const backendStage =
      stage as unknown as
        BackendStageShape;

    const nestedStageNumber =
      Number(
        backendStage
          .stageMaster?.stageNo
      );

    if (
      Number.isFinite(
        nestedStageNumber
      ) &&
      nestedStageNumber > 0
    ) {
      return nestedStageNumber;
    }

    const backendStageId =
      this.getBackendStageId(
        stage
      );

    return Number(
      this.stageMasters.find(
        stageMaster =>
          Number(
            stageMaster.stageId
          ) === backendStageId
      )?.stageNo ??
      0
    );
  }

  private getProjectCreatedAt():
    string | undefined {
    const backendProject =
      this.backendProject as
        (
          ProjectTeamDto &
          BackendProjectShape
        ) |
        null;

    return backendProject
      ?.createdAt;
  }

  private resolveSelectedStage(): void {
    if (
      this.displayStages.length === 0
    ) {
      return;
    }

    const requested =
      Number(
        this.selectedStageNumber ||
        this.initialStageNumber
      );

    if (
      this.displayStages.some(
        stage =>
          stage.number === requested
      )
    ) {
      this.selectedStageNumber =
        requested;

      return;
    }

    this.selectedStageNumber =
      this.displayStages.find(
        stage =>
          this.isCurrent(stage.status)
      )?.number ??
      this.displayStages[0].number;
  }

  private getSubmissionStatusForStage(
    stageNumber: number
  ): string {
    const status =
      this.displayStages.find(
        stage =>
          stage.number ===
          stageNumber
      )?.submissionStatus;

    return status
      ? this.getHistoryStatusLabel(
          status
        )
      : 'Not Submitted';
  }

  private selectAvailableProject(
    projects: ProjectTeamDto[]
  ): ProjectTeamDto | undefined {
    if (projects.length === 0) {
      return undefined;
    }

    const resolvedProjectId =
      this.resolveProjectId();

    if (resolvedProjectId !== null) {
      const matchingProject =
        projects.find(
          project =>
            Number(
              project.projectId
            ) === resolvedProjectId
        );

      if (matchingProject) {
        return matchingProject;
      }
    }

    const currentUserId =
      this.resolveCurrentUserId();

    if (currentUserId !== null) {
      const leaderProject =
        projects.find(
          project =>
            Number(
              project.teamLeaderId
            ) === currentUserId
        );

      if (leaderProject) {
        return leaderProject;
      }
    }

    return (
      projects.find(project => {
        const status =
          this.normalizeBackendStatus(
            project.projectStatus
          );

        return ![
          'completed',
          'closed',
          'cancelled',
          'canceled',
          'deleted'
        ].includes(status);
      }) ??
      projects[0]
    );
  }

  private resolveProjectId():
    number | null {
    const candidates: unknown[] = [
      this.projectId,

      this.route.snapshot
        .paramMap
        .get('projectId'),

      this.route.snapshot
        .paramMap
        .get('id'),

      this.route.snapshot
        .queryParamMap
        .get('projectId'),

      history.state?.projectId,

      this.readStorageValue(
        'projectId'
      ),

      this.readStorageValue(
        'selectedProjectId'
      )
    ];

    for (const candidate of candidates) {
      const parsedProjectId =
        this.parseNumericId(
          candidate
        );

      if (parsedProjectId !== null) {
        return parsedProjectId;
      }
    }

    return null;
  }

  private resolveCurrentUserId():
    number | null {
    const directKeys = [
      'userId',
      'currentUserId',
      'loggedInUserId'
    ];

    for (const key of directKeys) {
      const userId =
        this.parseNumericId(
          this.readStorageValue(key)
        );

      if (userId !== null) {
        return userId;
      }
    }

    const objectKeys = [
      'currentUser',
      'user',
      'authUser'
    ];

    for (const key of objectKeys) {
      const rawUser =
        this.readStorageValue(key);

      if (!rawUser) {
        continue;
      }

      try {
        const user =
          JSON.parse(
            rawUser
          ) as Record<
            string,
            unknown
          >;

        const userId =
          this.parseNumericId(
            user['userId'] ??
            user['id']
          );

        if (userId !== null) {
          return userId;
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  private parseNumericId(
    value: unknown
  ): number | null {
    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    const directNumber =
      Number(value);

    if (
      Number.isFinite(
        directNumber
      ) &&
      directNumber > 0
    ) {
      return directNumber;
    }

    const match =
      String(value)
        .match(/(\d+)$/);

    if (!match) {
      return null;
    }

    const extractedNumber =
      Number(match[1]);

    return (
      Number.isFinite(
        extractedNumber
      ) &&
      extractedNumber > 0
    )
      ? extractedNumber
      : null;
  }

  private readStorageValue(
    key: string
  ): string | null {
    return (
      localStorage.getItem(key) ??
      sessionStorage.getItem(key)
    );
  }

  private extractArray<T>(
    response: unknown
  ): T[] {
    if (Array.isArray(response)) {
      return response as T[];
    }

    if (
      !response ||
      typeof response !== 'object'
    ) {
      return [];
    }

    const record =
      response as
        Record<string, unknown>;

    const candidates = [
      record['data'],
      record['content'],
      record['body'],
      record['items'],
      record['results']
    ];

    for (const candidate of candidates) {
      if (Array.isArray(candidate)) {
        return candidate as T[];
      }
    }

    return [];
  }

  private normalizeStatus(
    status:
      string |
      null |
      undefined
  ): string {
    return (status ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '-');
  }

  private normalizeBackendStatus(
    status:
      string |
      null |
      undefined
  ): string {
    return (status ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '-');
  }

  private getFileExtension(
    fileName: string
  ): string {
    const dotIndex =
      fileName.lastIndexOf('.');

    if (
      dotIndex < 0 ||
      dotIndex ===
        fileName.length - 1
    ) {
      return '';
    }

    return fileName
      .slice(dotIndex + 1)
      .toLowerCase();
  }

  private calculateDaysRemaining(
    dateValue: string
  ): number {
    const deadline =
      new Date(dateValue);

    if (
      Number.isNaN(
        deadline.getTime()
      )
    ) {
      return 0;
    }

    const today = new Date();

    today.setHours(0, 0, 0, 0);
    deadline.setHours(0, 0, 0, 0);

    return Math.max(
      0,
      Math.ceil(
        (
          deadline.getTime() -
          today.getTime()
        ) /
        (1000 * 60 * 60 * 24)
      )
    );
  }

  private formatDisplayDate(
    dateValue:
      string |
      null |
      undefined
  ): string {
    if (!dateValue) {
      return 'Not Scheduled';
    }

    const date =
      new Date(dateValue);

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return dateValue;
    }

    return new Intl.DateTimeFormat(
      'en-IN',
      {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      }
    ).format(date);
  }

  private formatDateTime(
    dateValue:
      string |
      null |
      undefined
  ): string {
    if (!dateValue) {
      return 'Not Available';
    }

    const date =
      new Date(dateValue);

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return dateValue;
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

  private formatFileSize(
    size: number
  ): string {
    if (
      !Number.isFinite(size) ||
      size <= 0
    ) {
      return '0 B';
    }

    if (size < 1024) {
      return `${size} B`;
    }

    if (
      size <
      1024 * 1024
    ) {
      return (
        `${(size / 1024)
          .toFixed(1)} KB`
      );
    }

    return (
      `${(
        size /
        (1024 * 1024)
      ).toFixed(1)} MB`
    );
  }

  private getDateValue(
    dateValue:
      string |
      null |
      undefined
  ): number {
    if (!dateValue) {
      return 0;
    }

    const value =
      new Date(
        dateValue
      ).getTime();

    return Number.isNaN(value)
      ? 0
      : value;
  }

  private getNumericVersion(
    version:
      number |
      string
  ): number {
    if (typeof version === 'number') {
      return version;
    }

    const numericVersion =
      Number(
        version.replace(
          /[^0-9]/g,
          ''
        )
      );

    return Number.isFinite(
      numericVersion
    )
      ? numericVersion
      : 0;
  }

   private getUploadErrorMessage(
  error: unknown
): string {
  if (
    !error ||
    typeof error !== 'object'
  ) {
    return (
      'Unable to upload the document. ' +
      'Please try again.'
    );
  }

  const errorRecord =
    error as Record<string, unknown>;

  const status =
    Number(errorRecord['status']);

  const backendError =
    errorRecord['error'];

  if (
    typeof backendError === 'string' &&
    backendError.trim()
  ) {
    return backendError;
  }

  if (
    backendError &&
    typeof backendError === 'object'
  ) {
    const backendRecord =
      backendError as
        Record<string, unknown>;

    const backendMessage =
      backendRecord['message'] ??
      backendRecord['error'];

    if (
      typeof backendMessage === 'string' &&
      backendMessage.trim()
    ) {
      return backendMessage;
    }
  }

  if (status === 0) {
    return (
      'The upload service could not be reached. ' +
      'Verify that the API Gateway, Project service, ' +
      'and Document service are running.'
    );
  }

  if (status === 400) {
    return (
      'The backend rejected the document or submission data.'
    );
  }

  if (
    status === 401 ||
    status === 403
  ) {
    return (
      'You are not authorized to upload this document.'
    );
  }

  if (status === 404) {
    return (
      'The document upload endpoint or project stage was not found.'
    );
  }

  if (status === 413) {
    return (
      'The selected file is larger than the backend upload limit.'
    );
  }

  if (status >= 500) {
    return (
      'The backend failed while storing the document. ' +
      'Check the Project service and Document service logs.'
    );
  }

  return (
    'Unable to upload the document. ' +
    'Please try again.'
  );
}
}
