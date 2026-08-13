import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  catchError,
  forkJoin,
  map,
  Observable,
  of,
  switchMap
} from 'rxjs';

import {
  ProjectStageDto,
  ProjectTeamDto,
  StageMasterDto,
  TeamMemberDto
} from '../../../../core/models/project';

import {
  ProjectService
} from '../../../../core/services/project.service';

import {
  UserService
} from '../../../../core/services/user.service';

export interface OverviewProject {
  id: string;
  name: string;
  status: string;
  progress: number;
  currentStage: string;
  daysRemaining: number;
  startDate: string;
  submissionDate: string;
}

export interface OverviewFacultyGuide {
  initials: string;
  name: string;
  designation: string;
  department: string;
}

export interface OverviewTeamLeader {
  initials: string;
  name: string;
  role: string;
}

export interface OverviewTeamMember {
  id: number;
  initials: string;
  name: string;
  role?: string;
  color: string;
}

export interface OverviewProjectStage {
  number: number;
  name: string;
  status: string;
  summary?: string;
  startDate?: string;
  endDate?: string;
  daysRemaining?: number | string;
  tasks?: string[];
}

interface UserLookup {
  userId: number;
  name: string;
  roleName: string;
  department: string;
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
  projectStartDate?: string;
  startDate?: string;
}

interface BackendTeamMemberShape {
  isDeleted?: boolean;
}

interface OverviewBackendData {
  project: ProjectTeamDto;
  projectStages: ProjectStageDto[];
  stageMasters: StageMasterDto[];
  teamMembers: TeamMemberDto[];
}

interface ResolvedMember {
  membership: TeamMemberDto;
  user: UserLookup;
}

@Component({
  selector: 'app-overview',
  standalone: true,
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OverviewComponent implements OnInit {
  @Input()
  project: OverviewProject = {
    id: '',
    name: '',
    status: '',
    progress: 0,
    currentStage: '',
    daysRemaining: 0,
    startDate: '',
    submissionDate: ''
  };

  @Input()
  facultyGuide: OverviewFacultyGuide = {
    initials: '',
    name: '',
    designation: '',
    department: ''
  };

  @Input()
  teamLeader: OverviewTeamLeader = {
    initials: '',
    name: '',
    role: ''
  };

  @Input()
  teamMembers: OverviewTeamMember[] = [];

  @Input()
  stages: OverviewProjectStage[] = [];

  @Input()
  projectId: number | null = null;

  @Output()
  stageOpened = new EventEmitter<number>();

  isLoading = false;
  loadError = '';

  private readonly memberColors = [
    'green',
    'orange',
    'purple',
    'blue',
    'teal',
    'pink',
    'indigo',
    'red'
  ];

  constructor(
    private readonly projectService: ProjectService,
    private readonly userService: UserService,
    private readonly route: ActivatedRoute,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadOverview();
  }

  get displayStages(): OverviewProjectStage[] {
    return [...this.stages].sort(
      (first, second) =>
        Number(first.number) -
        Number(second.number)
    );
  }

  loadOverview(): void {
    const resolvedProjectId =
      this.resolveProjectId();

    if (resolvedProjectId !== null) {
      this.loadProjectById(
        resolvedProjectId
      );

      return;
    }

    this.loadFirstAvailableProject();
  }

  retryLoad(): void {
    this.loadOverview();
  }

  openStageDetail(
    stageNumber: number
  ): void {
    this.stageOpened.emit(stageNumber);
  }

  getProgressValue(
    progress: number | null | undefined
  ): number {
    if (
      typeof progress !== 'number' ||
      Number.isNaN(progress)
    ) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(
        0,
        Math.round(progress)
      )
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
    const normalizedStatus =
      this.normalizeStatus(status);

    return [
      'in-progress',
      'current',
      'active'
    ].includes(normalizedStatus);
  }

  isLocked(
    status: string | null | undefined
  ): boolean {
    return (
      !this.isCompleted(status) &&
      !this.isCurrent(status)
    );
  }

  getStageStatusLabel(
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

  getCurrentStageName(): string {
    const currentStage =
      this.displayStages.find(
        stage =>
          this.isCurrent(stage.status)
      );

    if (currentStage) {
      return currentStage.name;
    }

    if (this.isLoading) {
      return 'Loading';
    }

    return 'Not Started';
  }

  getMemberAvatarClass(
    color: string | null | undefined
  ): string {
    const normalizedColor = (
      color ?? ''
    )
      .trim()
      .toLowerCase();

    const supportedColors = [
      'purple',
      'violet',
      'blue',
      'green',
      'orange',
      'red',
      'pink',
      'teal',
      'indigo',
      'yellow'
    ];

    const avatarColor =
      supportedColors.includes(
        normalizedColor
      )
        ? normalizedColor
        : 'indigo';

    return `avatar-chip ${avatarColor}`;
  }

  private loadProjectById(
    projectId: number
  ): void {
    this.setLoadingState();

    forkJoin({
      project:
        this.projectService
          .getProjectById(projectId),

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
                  Number(stage.projectId) ===
                  projectId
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
          ),

      /*
       * TeamMemberController does not expose:
       *
       * GET /api/team-members/project/{projectId}
       *
       * Therefore, all team members are loaded and
       * filtered by projectId in this component.
       */
      teamMembers:
        this.projectService
          .getAllTeamMembers()
          .pipe(
            map(response => {
              const allMembers =
                this.extractArray<TeamMemberDto>(
                  response
                );

              return allMembers.filter(
                member => {
                  const backendMember =
                    member as
                      TeamMemberDto &
                      BackendTeamMemberShape;

                  return (
                    Number(
                      member.projectId
                    ) === projectId &&
                    backendMember
                      .isDeleted !== true
                  );
                }
              );
            }),

            catchError(error => {
              console.error(
                'Unable to load team members.',
                error
              );

              return of(
                [] as TeamMemberDto[]
              );
            })
          )
    })
      .pipe(
        switchMap(data =>
          this.resolvePeople(data)
        ),

        catchError(error => {
          console.error(
            'Unable to load project overview.',
            error
          );

          this.isLoading = false;
          this.loadError =
            'Unable to load project information.';

          this.changeDetector.markForCheck();

          return of(null);
        })
      )
      .subscribe(result => {
        if (!result) {
          return;
        }

        this.applyBackendData(
          result.data,
          result.faculty,
          result.teamLeader,
          result.members
        );

        this.isLoading = false;
        this.loadError = '';

        this.changeDetector.markForCheck();
      });
  }

  private loadFirstAvailableProject(): void {
    this.setLoadingState();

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

          this.isLoading = false;
          this.loadError =
            'Unable to load project information.';

          this.changeDetector.markForCheck();

          return of(
            [] as ProjectTeamDto[]
          );
        })
      )
      .subscribe(projects => {
        const selectedProject =
          this.selectProjectForCurrentUser(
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
          this.isLoading = false;
          this.loadError =
            'No ongoing project was found.';

          this.changeDetector.markForCheck();
          return;
        }

        this.loadProjectById(
          selectedProjectId
        );
      });
  }

  private resolvePeople(
    data: OverviewBackendData
  ): Observable<{
    data: OverviewBackendData;
    faculty: UserLookup;
    teamLeader: UserLookup;
    members: ResolvedMember[];
  }> {
    const memberRequests =
      data.teamMembers.map(membership =>
        this.getUserSafely(
          membership.traineeId,
          'Team Member'
        ).pipe(
          map(user => ({
            membership,
            user
          }))
        )
      );

    const resolvedMembers:
      Observable<ResolvedMember[]> =
      memberRequests.length > 0
        ? forkJoin(memberRequests)
        : of([] as ResolvedMember[]);

    return forkJoin({
      data: of(data),

      faculty:
        this.getUserSafely(
          data.project.facultyId,
          'Faculty'
        ),

      teamLeader:
        this.getUserSafely(
          data.project.teamLeaderId,
          'Team Leader'
        ),

      members:
        resolvedMembers
    });
  }

  private getUserSafely(
    userId: number,
    fallbackRole: string
  ): Observable<UserLookup> {
    const normalizedUserId =
      Number(userId);

    if (
      !Number.isFinite(
        normalizedUserId
      ) ||
      normalizedUserId <= 0
    ) {
      return of({
        userId: 0,
        name: fallbackRole,
        roleName: fallbackRole,
        department: ''
      });
    }

    return this.userService
      .getUserById(normalizedUserId)
      .pipe(
        map(response =>
          this.mapUserResponse(
            response,
            normalizedUserId,
            fallbackRole
          )
        ),

        catchError(error => {
          console.warn(
            `Unable to load user ${normalizedUserId}.`,
            error
          );

          return of({
            userId:
              normalizedUserId,

            name:
              `${fallbackRole} #${normalizedUserId}`,

            roleName:
              fallbackRole,

            department: ''
          });
        })
      );
  }

  private mapUserResponse(
    response: unknown,
    fallbackUserId: number,
    fallbackRole: string
  ): UserLookup {
    const responseBody =
      this.extractResponseBody(
        response
      );

    const userRecord =
      responseBody &&
      typeof responseBody ===
        'object'
        ? responseBody as
            Record<string, unknown>
        : {};

    const roleRecord =
      userRecord['role'] &&
      typeof userRecord['role'] ===
        'object'
        ? userRecord['role'] as
            Record<string, unknown>
        : {};

    return {
      userId:
        Number(
          userRecord['userId'] ??
          userRecord['id'] ??
          fallbackUserId
        ) || fallbackUserId,

      name:
        String(
          userRecord['name'] ??
          userRecord['fullName'] ??
          userRecord['userName'] ??
          `${fallbackRole} #${fallbackUserId}`
        ),

      roleName:
        String(
          userRecord['roleName'] ??
          roleRecord['roleName'] ??
          fallbackRole
        ),

      department:
        String(
          userRecord['department'] ??
          userRecord[
            'departmentName'
          ] ??
          ''
        )
    };
  }

  private applyBackendData(
    data: OverviewBackendData,
    faculty: UserLookup,
    teamLeader: UserLookup,
    resolvedMembers: ResolvedMember[]
  ): void {
    const projectDisplayDate =
      this.getProjectDisplayDate(
        data.project
      );

    const effectiveStageMasters =
      this.resolveStageMasters(
        data.stageMasters,
        data.projectStages
      );

    const mappedStages =
      this.mapStages(
        data.projectStages,
        effectiveStageMasters,
        projectDisplayDate
      );

    const currentStage =
      mappedStages.find(
        stage =>
          this.isCurrent(stage.status)
      );

    const backendProjectId =
      Number(
        data.project.projectId
      );

    this.stages = mappedStages;

    this.project = {
      id:
        Number.isFinite(
          backendProjectId
        )
          ? `PRJ-${String(
              backendProjectId
            ).padStart(3, '0')}`
          : '',

      name:
        data.project.projectName ||
        'Untitled Project',

      status:
        this.formatProjectStatus(
          data.project.projectStatus
        ),

      progress:
        this.calculateProgress(
          data.projectStages,
          effectiveStageMasters
        ),

      currentStage:
        currentStage?.name ||
        this.getCurrentStageFromBackend(
          data.projectStages,
          effectiveStageMasters
        ),

      daysRemaining:
        this.calculateDaysRemaining(
          data.project.deadline
        ),

      startDate:
        this.formatDisplayDate(
          projectDisplayDate
        ),

      submissionDate:
        this.formatDisplayDate(
          data.project.deadline
        )
    };

    this.facultyGuide = {
      initials:
        this.getInitials(
          faculty.name
        ),

      name:
        faculty.name,

      designation:
        'Faculty Guide',

      department:
        faculty.department ||
        'Engineering'
    };

    this.teamLeader = {
      initials:
        this.getInitials(
          teamLeader.name
        ),

      name:
        teamLeader.name,

      role:
        teamLeader.roleName ||
        'Team Leader'
    };

    this.teamMembers =
      resolvedMembers.map(
        (item, index) => ({
          id:
            item.membership
              .teamMemberId ??
            item.membership.traineeId,

          initials:
            this.getInitials(
              item.user.name
            ),

          name:
            item.user.name,

          role:
            item.membership.memberRole ||
            'Team Member',

          color:
            this.memberColors[
              index %
              this.memberColors.length
            ]
        })
      );

    this.changeDetector.markForCheck();
  }

  private mapStages(
    projectStages: ProjectStageDto[],
    stageMasters: StageMasterDto[],
    projectCreatedAt: string | null
  ): OverviewProjectStage[] {
    const effectiveStageMasters =
      this.resolveStageMasters(
        stageMasters,
        projectStages
      );

    return effectiveStageMasters
      .sort(
        (first, second) =>
          Number(first.stageNo) -
          Number(second.stageNo)
      )
      .map(
        (stageMaster, index) => {
          const projectStage =
            projectStages
              .filter(
                stage =>
                  this.getBackendStageId(
                    stage
                  ) ===
                  Number(
                    stageMaster.stageId
                  )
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
                    projectCreatedAt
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

            tasks: []
          };
        }
      );
  }

  /*
   * Primary source:
   * GET /stage-master
   *
   * Fallback source:
   * nested stageMaster objects returned by
   * GET /project-stage/all
   *
   * No stage names or counts are hardcoded here.
   */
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
          Number.isFinite(
            Number(
              stageMaster.stageNo
            )
          ) &&
          Boolean(
            stageMaster.stageName
          )
      );

    if (validStageMasters.length > 0) {
      return [...validStageMasters];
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

  private mapStageStatus(
    stage: ProjectStageDto | undefined
  ): string {
    if (!stage) {
      return 'locked';
    }

    const normalizedStatus =
      this.normalizeBackendStatus(
        stage.submissionStatus
      );

    if (
      normalizedStatus ===
        'approved' ||
      normalizedStatus ===
        'completed'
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
      ].includes(normalizedStatus)
    ) {
      return 'in-progress';
    }

    return 'locked';
  }

  private calculateProgress(
    projectStages: ProjectStageDto[],
    stageMasters: StageMasterDto[]
  ): number {
    const totalStageCount =
      stageMasters.length;

    if (totalStageCount === 0) {
      return 0;
    }

    const completedStageIds =
      new Set(
        projectStages
          .filter(stage => {
            const status =
              this.normalizeBackendStatus(
                stage.submissionStatus
              );

            return (
              status === 'approved' ||
              status === 'completed'
            );
          })
          .map(stage =>
            this.getBackendStageId(
              stage
            )
          )
          .filter(
            stageId =>
              Number.isFinite(stageId) &&
              stageId > 0
          )
      );

    return Math.round(
      (
        completedStageIds.size /
        totalStageCount
      ) * 100
    );
  }

  private getCurrentStageFromBackend(
    projectStages: ProjectStageDto[],
    stageMasters: StageMasterDto[]
  ): string {
    const currentProjectStage =
      projectStages.find(
        stage =>
          stage.currentStage === true
      );

    if (!currentProjectStage) {
      return 'Not Started';
    }

    const nestedStageName =
      this.getBackendStageName(
        currentProjectStage
      );

    if (nestedStageName) {
      return nestedStageName;
    }

    const backendStageId =
      this.getBackendStageId(
        currentProjectStage
      );

    return (
      stageMasters.find(
        stageMaster =>
          Number(
            stageMaster.stageId
          ) === backendStageId
      )?.stageName ||
      'Not Started'
    );
  }

  /*
   * Project_Stage_Entity returns:
   *
   * stageMaster: {
   *   stageId,
   *   stageNo,
   *   stageName,
   *   description
   * }
   */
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

  private getBackendStageName(
    stage: ProjectStageDto
  ): string {
    const backendStage =
      stage as unknown as
        BackendStageShape;

    return String(
      backendStage
        .stageMaster?.stageName ??
      ''
    ).trim();
  }

  private getProjectDisplayDate(
    project: ProjectTeamDto
  ): string | null {
    const backendProject =
      project as
        ProjectTeamDto &
        BackendProjectShape;

    return (
      backendProject.projectStartDate ??
      backendProject.startDate ??
      backendProject.createdAt ??
      null
    );
  }

  private resolveProjectId():
    number | null {
    const candidates: unknown[] = [
      this.projectId,

      this.route.snapshot.paramMap.get(
        'projectId'
      ),

      this.route.snapshot.paramMap.get(
        'id'
      ),

      this.route.snapshot
        .queryParamMap
        .get('projectId'),

      history.state?.projectId,

      this.readStoredValue(
        'projectId'
      ),

      this.readStoredValue(
        'selectedProjectId'
      ),

      this.extractNumericId(
        this.project.id
      )
    ];

    for (
      const candidate of candidates
    ) {
      const parsedValue =
        this.parsePositiveNumber(
          candidate
        );

      if (parsedValue !== null) {
        return parsedValue;
      }
    }

    return null;
  }

  private selectProjectForCurrentUser(
    projects: ProjectTeamDto[]
  ): ProjectTeamDto | undefined {
    if (projects.length === 0) {
      return undefined;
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

    const activeProject =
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
      });

    return (
      activeProject ??
      projects[0]
    );
  }

  private resolveCurrentUserId():
    number | null {
    const directKeys = [
      'userId',
      'currentUserId',
      'loggedInUserId'
    ];

    for (const key of directKeys) {
      const parsedUserId =
        this.parsePositiveNumber(
          this.readStoredValue(key)
        );

      if (parsedUserId !== null) {
        return parsedUserId;
      }
    }

    const objectKeys = [
      'currentUser',
      'user',
      'authUser'
    ];

    for (const key of objectKeys) {
      const rawUser =
        this.readStoredValue(key);

      if (!rawUser) {
        continue;
      }

      try {
        const parsedUser =
          JSON.parse(rawUser) as
            Record<string, unknown>;

        const parsedUserId =
          this.parsePositiveNumber(
            parsedUser['userId'] ??
            parsedUser['id']
          );

        if (parsedUserId !== null) {
          return parsedUserId;
        }
      } catch {
        continue;
      }
    }

    return null;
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

  private readStoredValue(
    key: string
  ): string | null {
    return (
      localStorage.getItem(key) ??
      sessionStorage.getItem(key)
    );
  }

  private parsePositiveNumber(
    value: unknown
  ): number | null {
    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    const parsedValue =
      Number(value);

    if (
      !Number.isFinite(
        parsedValue
      ) ||
      parsedValue <= 0
    ) {
      return null;
    }

    return parsedValue;
  }

  private extractNumericId(
    value:
      string |
      number |
      null |
      undefined
  ): number | null {
    if (typeof value === 'number') {
      return this.parsePositiveNumber(
        value
      );
    }

    const numericMatch =
      String(value ?? '')
        .match(/(\d+)$/);

    return numericMatch
      ? this.parsePositiveNumber(
          numericMatch[1]
        )
      : null;
  }

  private calculateDaysRemaining(
    dateValue:
      string |
      null |
      undefined
  ): number {
    if (!dateValue) {
      return 0;
    }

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
        month: 'long',
        year: 'numeric'
      }
    ).format(date);
  }

  private formatProjectStatus(
    status:
      string |
      null |
      undefined
  ): string {
    if (!status) {
      return 'Not Started';
    }

    return status
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(
        /\b\w/g,
        character =>
          character.toUpperCase()
      );
  }

  private getInitials(
    name:
      string |
      null |
      undefined
  ): string {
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
        word =>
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
      words[
        words.length - 1
      ].charAt(0)
    ).toUpperCase();
  }

  private extractResponseBody(
    response: unknown
  ): unknown {
    if (
      !response ||
      typeof response !== 'object'
    ) {
      return response;
    }

    const responseRecord =
      response as
        Record<string, unknown>;

    return (
      responseRecord['data'] ??
      responseRecord['body'] ??
      responseRecord['user'] ??
      response
    );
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

  private setLoadingState(): void {
    this.isLoading = true;
    this.loadError = '';

    this.changeDetector.markForCheck();
  }
}