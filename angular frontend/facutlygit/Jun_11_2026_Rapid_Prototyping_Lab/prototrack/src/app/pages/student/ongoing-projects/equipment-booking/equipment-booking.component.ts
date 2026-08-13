import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatTimepickerDirective, MatTimepickerToggleDirective } from 'mat-timepicker';

import {
  EquipmentMasterResponseDto,
  EquipmentResponseDto,
  EquipmentBookingRequestDto,
  EquipmentBookingResponseDto,
  EquipmentMaintenanceResponseDto
} from '../../../../core/models/equipment';

import { EquipmentService } from '../../../../core/services/equipment.service';
import { ProjectService } from '../../../../core/services/project.service';

interface Equipment {
  id: number;
  name: string;
  category: string;
  units: number;
  image: string;
  description: string;
  gradient: string;

  equipmentMasterId?: number;
  equipmentCode?: string;
}

interface EquipmentUnit {
  value: string;
}

interface TimeSlot {
  startMin: number;
  endMin: number;
  from: string;
  to: string;
  status: 'available' | 'booked' | 'maintenance';
  leftPct: number;
  widthPct: number;
}

interface EquipmentBooking {
  id: string;
  equipment: string;
  unit: string;
  date: string;
  timeSlot: string;
  purpose: string;
  status:
    | 'pending'
    | 'approval-pending'
    | 'approved'
    | 'rejected'
    | 'completed'
    | 'cancelled';

  backendBookingId?: number;
  equipmentId?: number;
  projectId?: number;
  requestedBy?: number;
}

@Component({
  selector: 'app-equipment-booking',
  standalone: true,
  imports: [CommonModule, FormsModule, MatTimepickerDirective, MatTimepickerToggleDirective],
  templateUrl: './equipment-booking.component.html',
  styleUrl: './equipment-booking.component.css'
})
export class EquipmentBookingComponent implements OnInit, OnChanges {

  onFromTimeChange(value: any): void {
  const time = this.normalizeTimeValue(value);

  this.fromTimeValue = time;
  this.fromTime = time;
}

onToTimeChange(value: any): void {
  const time = this.normalizeTimeValue(value);

  this.toTimeValue = time;
  this.toTime = time;
}

private normalizeTimeValue(value: any): string {
  if (!value) {
    return '';
  }

  // Already a string
  if (typeof value === 'string') {
    return value;
  }

  // Date object
  if (value instanceof Date) {
    let hours = value.getHours();
    const minutes = value.getMinutes();

    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12 || 12;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
  }

  // Angular Material time value/object
  if (
    typeof value === 'object' &&
    typeof value.hour === 'number'
  ) {
    let hours = value.hour;
    const minutes = Number(value.minute || 0);

    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12 || 12;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
  }

  return String(value);
}
  /*
   * Angular version of the original equipment-booking JavaScript.
   *
   * Existing UI structure is preserved.
   *
   * Backend integration:
   * - EquipmentService -> equipment, bookings, maintenance
   * - ProjectService -> Scrum / Member role
   * - API Gateway -> http://localhost:8080
   */

  @Input() project: any;

  // =========================================================
  // TRAINEE ROLE
  // =========================================================

  memberRole: string = '';
  isScrum: boolean = false;
  isMember: boolean = false;
  roleLoading: boolean = true;

  // =========================================================
  // BACKEND DATA
  // =========================================================

  equipmentMasters: EquipmentMasterResponseDto[] = [];
  equipmentItems: EquipmentResponseDto[] = [];

  // Bookings belonging to the current project/user view.
  backendBookings: EquipmentBookingResponseDto[] = [];

  // All bookings are used for slot availability so another user's
  // or another project's booking also blocks the slot.
  availabilityBookings: EquipmentBookingResponseDto[] = [];

  maintenanceRecords: EquipmentMaintenanceResponseDto[] = [];

  dataLoading: boolean = true;
  dataError: string = '';

  selectedEquipmentId: number | null = null;
  selectedEquipmentMasterId: number | null = null;

  // =========================================================
  // PAGE / VIEW STATE
  // =========================================================

  currentView:
    | 'select'
    | 'unit'
    | 'form'
    | 'bookings'
    | 'details' = 'select';


  // =========================================================
  // EQUIPMENT CATALOG
  // =========================================================

  equipment: Equipment[] = [];

  filteredEquipment: Equipment[] = [];

  equipmentSearch = '';
  equipmentCategory = 'All Categories';

  // =========================================================
  // SELECTED EQUIPMENT
  // =========================================================

  selectedEquipment: Equipment | null = null;

  equipmentUnits: string[] = [];

  selectedUnit = '';

  // =========================================================
  // BOOKING FORM
  // =========================================================

  bookingDate = '';
  fromTime = '';
  toTime = '';
  fromTimeValue = '';
  toTimeValue = '';
  bookingPurpose = '';
  isSubmittingBooking = false;

  // Local date used by the date picker. Avoids UTC date shifting.
  minBookingDate = '';

  availableTimeSlots: TimeSlot[] = [];

  reservedTimeSlots: Array<{
    from: string;
    to: string;
    status: 'booked' | 'maintenance';
  }> = [];

  // =========================================================
  // MY BOOKINGS
  // =========================================================

  bookings: EquipmentBooking[] = [];

  filteredBookings: EquipmentBooking[] = [];

  bookingSearch = '';
  bookingEquipmentFilter = 'All Equipment';
  bookingStatusFilter = 'All Status';

  selectedBooking: EquipmentBooking | null = null;

  // =========================================================
  // EQUIPMENT DETAILS
  // =========================================================

  equipmentDetails: Equipment | null = null;

  // =========================================================
  // TIME PICKER
  // =========================================================

  timePickerOpen = false;

  timePickerTarget:
    | 'from'
    | 'to'
    | null = null;

  timePickerMode:
    | 'hour'
    | 'minute' = 'hour';

  timePickerHour = 12;

  timePickerMinute = 0;

  timePickerAmPm:
    | 'AM'
    | 'PM' = 'AM';

  isClockDragging = false;

  readonly clockCenter = 128;

  readonly clockRadius = 104;

  readonly timeHandLength = 90;

  timePickerValues: number[] = [];

  // =========================================================
  // TOAST
  // =========================================================

  toastMessage = '';

  toastType:
    | 'success'
    | 'error'
    | 'warning' = 'success';

  private toastTimer?:
    ReturnType<typeof setTimeout>;

  // =========================================================
  // CONSTRUCTOR
  // =========================================================

  constructor(
    private equipmentService: EquipmentService,
    private projectService: ProjectService,
    private cdr: ChangeDetectorRef
  ) {}

  // =========================================================
  // INITIALIZATION
  // =========================================================

  ngOnInit(): void {

    this.minBookingDate = this.getTodayDate();

    this.loadTraineeRole();

    this.loadEquipmentData();

  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['project']) {
      this.loadBookings();
      this.cdr.markForCheck();
    }
  }

  // =========================================================
  // LOAD TRAINEE ROLE
  // =========================================================

  loadTraineeRole(): void {

    const userId =
      Number(
        localStorage.getItem('userId')
      );

    if (!userId) {

      console.error(
        'User ID not found in localStorage.'
      );

      this.memberRole = '';
      this.isScrum = false;
      this.isMember = false;
      this.roleLoading = false;

      return;
    }

    this.projectService
      .getAllTeamMembers()
      .subscribe({

        next: (teamMembers: any[]) => {

          const trainee =
            teamMembers.find(
              member =>
                Number(member.traineeId) ===
                userId
            );

          if (!trainee) {

            console.warn(
              'No team member found for trainee ID:',
              userId
            );

            this.memberRole = '';
            this.isScrum = false;
            this.isMember = false;

          } else {

            this.memberRole =
              trainee.memberRole?.trim() || '';

            this.isScrum =
              this.memberRole.toLowerCase() ===
              'scrum';

            this.isMember =
              this.memberRole.toLowerCase() ===
              'member';

            console.log(
              'Logged-in Trainee ID:',
              userId
            );

            console.log(
              'Member Role:',
              this.memberRole
            );

            console.log(
              'Is Scrum:',
              this.isScrum
            );

            console.log(
              'Is Member:',
              this.isMember
            );
          }

          this.roleLoading = false;
          this.cdr.markForCheck();

        },

        error: (error) => {

          console.error(
            'Failed to load trainee role:',
            error
          );

          this.memberRole = '';
          this.isScrum = false;
          this.isMember = false;
          this.roleLoading = false;
          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // LOAD ALL EQUIPMENT DATA
  // =========================================================

  loadEquipmentData(): void {

    this.dataLoading = true;
    this.dataError = '';

    this.equipmentService
      .getEquipmentMasters()
      .subscribe({

        next: (masters) => {

          this.equipmentMasters =
            masters || [];

          this.buildEquipmentList();

          this.loadEquipmentItems();

          this.cdr.markForCheck();

        },

        error: (error) => {

          console.error(
            'Failed to load equipment masters:',
            error
          );

          this.dataError =
            'Unable to load equipment data.';

          this.loadEquipmentItems();

          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // LOAD EQUIPMENT ITEMS
  // =========================================================

  loadEquipmentItems(): void {

    this.equipmentService
      .getEquipments()
      .subscribe({

        next: (equipments) => {

          this.equipmentItems =
            equipments || [];

          /*
           * If equipment masters were not available,
           * build the catalog directly from equipment items.
           */
          if (
            this.equipment.length === 0 &&
            this.equipmentItems.length > 0
          ) {

            this.buildEquipmentListFromItems();

          }

          this.loadBookings();

          this.cdr.markForCheck();

        },

        error: (error) => {

          console.error(
            'Failed to load equipment items:',
            error
          );

          this.equipmentItems = [];

          if (
            this.equipment.length === 0
          ) {

            this.dataError =
              'Unable to load equipment items.';

          }

          this.loadBookings();

          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // BUILD EQUIPMENT LIST FROM MASTER
  // =========================================================

  buildEquipmentList(): void {

    this.equipment =
      this.equipmentMasters.map(
        master => {

          let image =
            'assets/images/equipment/default-equipment.png';

          if (
            typeof master.equipmentImage ===
            'string' &&
            master.equipmentImage.trim()
          ) {

            image =
              master.equipmentImage;

          }

          return {

            id:
              master.equipmentMasterId,

            name:
              master.equipmentName,

            category:
              master.equipmentType,

            units:
              master.totalQuantity,

            image:

              image,

            description:
              master.specification ||
              master.remarks ||
              'Equipment available in the laboratory.',

            gradient:
              'linear-gradient(135deg,#1e3a8a,#3b82f6)',

            equipmentMasterId:
              master.equipmentMasterId,

            equipmentCode:
              master.equipmentCode

          };

        }
      );

    this.filteredEquipment =
      [...this.equipment];

  }

  // =========================================================
  // BUILD EQUIPMENT LIST FROM ITEMS
  // =========================================================

  buildEquipmentListFromItems(): void {

    const grouped =
      new Map<number, Equipment>();

    this.equipmentItems
      .forEach(item => {

        if (
          grouped.has(
            item.equipmentMasterId
          )
        ) {

          const existing =
            grouped.get(
              item.equipmentMasterId
            );

          if (existing) {
            existing.units++;
          }

          return;
        }

        grouped.set(
          item.equipmentMasterId,
          {

            id:
              item.equipmentMasterId,

            name:
              item.equipmentName,

            category:
              'Equipment',

            units:
              1,

            image:
              'assets/images/equipment/default-equipment.png',

            description:
              item.remarks ||
              'Equipment available in the laboratory.',

            gradient:
              'linear-gradient(135deg,#1e3a8a,#3b82f6)',

            equipmentMasterId:
              item.equipmentMasterId,

            equipmentCode:
              item.equipmentCode

          }
        );

      });

    this.equipment =
      Array.from(
        grouped.values()
      );

    this.filteredEquipment =
      [...this.equipment];

  }

  // =========================================================
  // LOAD BOOKINGS
  // =========================================================

  loadBookings(): void {

    const projectId = this.getProjectId();

    this.equipmentService
      .getBookingsByProjectId(projectId)
      .subscribe({

          next: (bookings) => {

            this.backendBookings =
              bookings || [];

            this.buildBookingList();

            // Slot availability must use ALL bookings.
            this.loadAllBookingsForAvailability();

            this.cdr.markForCheck();

          },

          error: (error) => {

            console.warn(
              'Project bookings could not be loaded.',
              error
            );

            this.backendBookings = [];

            this.buildBookingList();

            // Still load all bookings so availability works.
            this.loadAllBookingsForAvailability();

            this.cdr.markForCheck();

          }

        });

  }

  // =========================================================
  // LOAD ALL BOOKINGS FOR SLOT AVAILABILITY
  // =========================================================

  loadAllBookingsForAvailability(): void {

    this.equipmentService
      .getBookings()
      .subscribe({

        next: (bookings) => {

          this.availabilityBookings =
            bookings || [];

          this.loadMaintenance();

          // Recalculate immediately if the booking form is open.
          if (
            this.currentView === 'form' &&
            this.bookingDate &&
            this.selectedEquipmentId
          ) {
            this.loadSlotAvailability();
          }

          this.cdr.markForCheck();

        },

        error: (error) => {

          console.error(
            'Failed to load all bookings for slot availability:',
            error
          );

          this.availabilityBookings = [];

          this.loadMaintenance();

          if (
            this.currentView === 'form' &&
            this.bookingDate &&
            this.selectedEquipmentId
          ) {
            this.loadSlotAvailability();
          }

          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // LOAD ALL BOOKINGS
  // =========================================================
  // Kept for compatibility with existing code.

  loadAllBookings(): void {

    this.loadAllBookingsForAvailability();

  }

  // =========================================================
  // BUILD BOOKING LIST
  // =========================================================

  buildBookingList(): void {

    this.bookings =
      this.backendBookings.map(
        booking => {

          const equipment =
            this.equipmentItems.find(
              item =>
                item.equipmentId ===
                booking.equipmentId
            );

          return {

            id:
              String(
                booking.bookingId
              ),

            equipment:
              equipment?.equipmentName ||
              'Equipment',

            unit:
              booking.assetCode,

            date:
              this.formatBookingDate(
                booking.bookingDate
              ),

            timeSlot:
              `${booking.fromTime} - ${booking.toTime}`,

            purpose:
              booking.purpose ||
              '—',

            status:
              this.mapBookingStatus(
                booking.approvalStatus
              ),

            backendBookingId:
              booking.bookingId,

            equipmentId:
              booking.equipmentId,

            projectId:
              booking.projectId,

            requestedBy:
              booking.requestedBy

          };

        }
      );

    this.filteredBookings =
      [...this.bookings];

  }

  // =========================================================
  // LOAD MAINTENANCE
  // =========================================================

  loadMaintenance(): void {

    this.equipmentService
      .getMaintenanceRecords()
      .subscribe({

        next: (records) => {

          this.maintenanceRecords =
            records || [];

          this.dataLoading = false;

          this.cdr.markForCheck();

        },

        error: (error) => {

          console.error(
            'Failed to load maintenance records:',
            error
          );

          this.maintenanceRecords = [];

          this.dataLoading = false;

          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // NAVIGATION
  // =========================================================

  backToOngoingProjects(): void {

    this.showToast(
      'Back to project requested.',
      'success'
    );

  }

  showSelectEquipmentPage(): void {

    this.currentView =
      'select';

    this.selectedBooking =
      null;

    this.cdr.markForCheck();

  }

  showMyBookingsPage(): void {

    this.currentView =
      'bookings';

    this.selectedBooking =
      null;

    this.filterBookings();

    this.cdr.markForCheck();

  }

  backToSelectEquipment(): void {

    this.currentView =
      'select';

    this.selectedEquipment =
      null;

    this.selectedUnit =
      '';

    this.equipmentUnits =
      [];

    this.selectedEquipmentId =
      null;

    this.cdr.markForCheck();

  }

  backToEquipmentUnit(): void {

    this.currentView =
      'unit';

    this.cdr.markForCheck();

  }

  backToMyBookings(): void {

    this.currentView =
      'bookings';

    this.selectedBooking =
      null;

    this.cdr.markForCheck();

  }

  // =========================================================
  // EQUIPMENT SEARCH & FILTER
  // =========================================================

  filterEquipment(): void {

    const search =
      this.equipmentSearch
        .trim()
        .toLowerCase();

    const category =
      this.equipmentCategory
        .toLowerCase();

    this.filteredEquipment =
      this.equipment.filter(
        item => {

          const matchesSearch =
            !search ||
            item.name
              .toLowerCase()
              .includes(search);

          const matchesCategory =
            this.equipmentCategory ===
              'All Categories' ||
            item.category
              .toLowerCase() ===
              category;

          return (
            matchesSearch &&
            matchesCategory
          );

        }
      );

  }

  resetEquipmentFilter(): void {

    this.equipmentSearch =
      '';

    this.equipmentCategory =
      'All Categories';

    this.filteredEquipment =
      [...this.equipment];

  }

  // =========================================================
  // EQUIPMENT DETAILS
  // =========================================================

  viewEquipmentDetails(
    equipment: Equipment
  ): void {

    this.equipmentDetails =
      equipment;

  }

  closeEquipmentDetails(): void {

    this.equipmentDetails =
      null;

  }

  bookFromDetails(): void {

    if (!this.equipmentDetails) {
      return;
    }

    const equipment =
      this.equipmentDetails;

    this.equipmentDetails =
      null;

    this.openEquipmentSelection(
      equipment
    );

  }

  // =========================================================
  // SELECT EQUIPMENT
  // =========================================================

  openEquipmentSelection(
    equipment: Equipment
  ): void {

    /*
     * Member can view equipment but cannot
     * start the booking process.
     */
    if (!this.isScrum) {

      this.showToast(
        'Only Scrum members can book equipment.',
        'warning'
      );

      return;

    }

    this.selectedEquipment =
      equipment;

    this.selectedUnit =
      '';

    this.selectedEquipmentId =
      null;

    this.selectedEquipmentMasterId =
      equipment.equipmentMasterId || null;

    /*
     * Get actual equipment units from backend.
     * assetCode is used by the UI as the unit value.
     */
    const units =
      this.equipmentItems.filter(
        item =>
          item.equipmentMasterId ===
          equipment.equipmentMasterId
      );

    this.equipmentUnits =
      units
        .map(
          item => item.assetCode?.trim()
        )
        .filter(
          (assetCode): assetCode is string =>
            typeof assetCode === 'string' &&
            assetCode.length > 0
        );

    /*
     * Do not generate fake units.
     * Only real equipment records returned by the backend
     * can be selected and booked.
     */
    if (this.equipmentUnits.length === 0) {

      this.showToast(
        'No valid equipment units are available for this equipment.',
        'warning'
      );

      return;

    }

    this.currentView =
      'unit';

  }

  // =========================================================
  // CONTINUE TO BOOKING FORM
  // =========================================================

  continueBooking(): void {

    if (!this.isScrum) {

      this.showToast(
        'Only Scrum members can book equipment.',
        'warning'
      );

      return;

    }

    if (!this.selectedUnit) {

      this.showToast(
        'Please select an equipment unit.',
        'error'
      );

      return;

    }

    const selected =
      this.equipmentItems.find(
        item =>
          item.equipmentMasterId ===
            this.selectedEquipmentMasterId &&
          item.assetCode?.trim() ===
            this.selectedUnit.trim()
      );

    if (selected) {

      this.selectedEquipmentId =
        selected.equipmentId;

    }

    if (!this.selectedEquipmentId) {

      this.showToast(
        'Unable to identify the selected equipment unit.',
        'error'
      );

      return;

    }

    this.currentView =
      'form';

    this.bookingDate =
      '';

    this.fromTime =
      '';

    this.toTime =
      '';

    this.bookingPurpose =
      '';

    this.availableTimeSlots =
      [];

    this.reservedTimeSlots =
      [];

  }

  // =========================================================
  // BOOKING DATE / SLOT AVAILABILITY
  // =========================================================

  loadSlotAvailability(): void {

    if (
      !this.bookingDate ||
      !this.selectedEquipmentId
    ) {

      this.availableTimeSlots = [];
      this.reservedTimeSlots = [];

      return;

    }

    /*
     * Match the Spring Boot booking window:
     * 09:00 AM - 05:00 PM.
     *
     * Maintenance remains full-day because the backend provides
     * only startDate and endDate, not maintenance times.
     */

    if (
      this.minBookingDate &&
      this.bookingDate < this.minBookingDate
    ) {

      this.availableTimeSlots = [];
      this.reservedTimeSlots = [];

      this.showToast(
        'Past dates are not allowed for equipment booking.',
        'error'
      );

      return;

    }

    const startLimit = 9 * 60;
    const endLimit = 17 * 60;
    const totalRange = endLimit - startLimit;

    const slotDefinitions = [
      { startMin: 9 * 60, endMin: 11 * 60 },
      { startMin: 11 * 60, endMin: 13 * 60 },
      { startMin: 13 * 60, endMin: 15 * 60 },
      { startMin: 15 * 60, endMin: 17 * 60 }
    ];

    const segments: TimeSlot[] = [];
    this.reservedTimeSlots = [];

    const selectedDate = this.bookingDate;

    /*
     * IMPORTANT:
     * Use ALL bookings here, not only the current project's bookings.
     * Pending/Approved/Completed bookings block the slot.
     * Rejected/Cancelled bookings do not.
     */
    const equipmentBookings =
      this.availabilityBookings.filter(
        booking => {

          const sameEquipment =
            booking.equipmentId ===
            this.selectedEquipmentId;

          const sameDate =
            this.normalizeBackendDate(
              booking.bookingDate
            ) === selectedDate;

          const status =
            booking.approvalStatus
              ?.toLowerCase()
              .trim();

          const inactive =
            status === 'rejected' ||
            status === 'cancelled';

          return (
            sameEquipment &&
            sameDate &&
            !inactive
          );

        }
      );

    const equipmentMaintenance =
      this.maintenanceRecords.filter(
        maintenance => {

          const sameEquipment =
            maintenance.equipmentId ===
            this.selectedEquipmentId;

          const start =
            this.normalizeBackendDate(
              maintenance.startDate
            );

          const end =
            this.normalizeBackendDate(
              maintenance.endDate
            );

          return (
            sameEquipment &&
            selectedDate >= start &&
            selectedDate <= end
          );

        }
      );

    slotDefinitions.forEach(
      definition => {

        const from =
          this.formatMinutesToTime(
            definition.startMin
          );

        const to =
          this.formatMinutesToTime(
            definition.endMin
          );

        const bookingConflict =
          equipmentBookings.some(
            booking => {

              const bookingFrom =
                this.mtpToMinutes(
                  booking.fromTime
                );

              const bookingTo =
                this.mtpToMinutes(
                  booking.toTime
                );

              if (
                bookingFrom === null ||
                bookingTo === null
              ) {
                return false;
              }

              return (
                definition.startMin < bookingTo &&
                definition.endMin > bookingFrom
              );

            }
          );

        const maintenanceConflict =
          equipmentMaintenance.length > 0;

        let status:
          | 'available'
          | 'booked'
          | 'maintenance' =
          'available';

        if (bookingConflict) {
          status = 'booked';
        } else if (maintenanceConflict) {
          status = 'maintenance';
        }

        const leftPct =
          (
            (definition.startMin - startLimit) /
            totalRange
          ) * 100;

        const widthPct =
          (
            (definition.endMin - definition.startMin) /
            totalRange
          ) * 100;

        segments.push({
          startMin: definition.startMin,
          endMin: definition.endMin,
          from,
          to,
          status,
          leftPct,
          widthPct
        });

        if (
          status === 'booked' ||
          status === 'maintenance'
        ) {

          this.reservedTimeSlots.push({
            from,
            to,
            status
          });

        }

      }
    );

    this.availableTimeSlots = segments;

  }

  // =========================================================
  // TIME SLOT SELECTION
  // =========================================================

  selectTimelineSlot(
    from: string,
    to: string
  ): void {

    /*
     * Do not allow selection of a reserved slot.
     */
    const reserved =
      this.reservedTimeSlots.some(
        slot =>
          slot.from === from &&
          slot.to === to
      );

    if (reserved) {

      this.showToast(
        'This time slot is not available.',
        'warning'
      );

      return;

    }

    this.fromTime =
      from;

    this.toTime =
      to;

    this.showToast(
      `Selected slot: ${from} to ${to}`,
      'success'
    );

  }

  // =========================================================
  // TIME PICKER
  // =========================================================

  openTimePicker(
    target: 'from' | 'to'
  ): void {

    this.timePickerTarget =
      target;

    const existing =
      target === 'from'
        ? this.fromTime
        : this.toTime;

    if (existing) {

      const parsed =
        this.parseTime12(existing);

      if (parsed) {

        this.timePickerHour =
          parsed.hour;

        this.timePickerMinute =
          parsed.minute;

        this.timePickerAmPm =
          parsed.ampm;

      }

    } else {

      this.timePickerHour =
        12;

      this.timePickerMinute =
        0;

      this.timePickerAmPm =
        'AM';

    }

    this.timePickerMode =
      'hour';

    this.updateTimePickerValues();

    this.timePickerOpen =
      true;

  }

  closeTimePicker(): void {

    this.timePickerOpen =
      false;

    this.timePickerTarget =
      null;

    this.isClockDragging =
      false;

  }

  closeTimePickerOnOverlay(
    event: MouseEvent
  ): void {

    if (
      event.target ===
      event.currentTarget
    ) {

      this.closeTimePicker();

    }

  }

  setTimePickerMode(
    mode: 'hour' | 'minute'
  ): void {

    this.timePickerMode =
      mode;

    this.updateTimePickerValues();

  }

  setTimePickerAmPm(
    value: 'AM' | 'PM'
  ): void {

    this.timePickerAmPm =
      value;

  }

  updateTimePickerValues(): void {

    if (
      this.timePickerMode ===
      'hour'
    ) {

      this.timePickerValues = [
        12, 1, 2, 3, 4, 5,
        6, 7, 8, 9, 10, 11
      ];

    } else {

      this.timePickerValues = [
        0, 5, 10, 15, 20, 25,
        30, 35, 40, 45, 50, 55
      ];

    }

  }

  isTimeValueSelected(
    value: number
  ): boolean {

    if (
      this.timePickerMode ===
      'hour'
    ) {

      return (
        value ===
        this.timePickerHour
      );

    }

    return (
      value ===
      Math.round(
        this.timePickerMinute / 5
      ) * 5
    );

  }

  formatClockValue(
    value: number
  ): string {

    if (
      this.timePickerMode ===
      'minute'
    ) {

      return String(value)
        .padStart(2, '0');

    }

    return String(value);

  }

  getClockX(
    value: number
  ): number {

    const index =
      this.timePickerValues
        .indexOf(value);

    const angle =
      (index / 12) *
      2 *
      Math.PI -
      Math.PI / 2;

    return (
      this.clockCenter +
      this.clockRadius *
      Math.cos(angle)
    );

  }

  getClockY(
    value: number
  ): number {

    const index =
      this.timePickerValues
        .indexOf(value);

    const angle =
      (index / 12) *
      2 *
      Math.PI -
      Math.PI / 2;

    return (
      this.clockCenter +
      this.clockRadius *
      Math.sin(angle)
    );

  }

  get timeHandAngle(): number {

    if (
      this.timePickerMode ===
      'hour'
    ) {

      const index =
        this.timePickerValues
          .indexOf(
            this.timePickerHour
          );

      return index < 0
        ? 0
        : (
            index / 12
          ) * 360;

    }

    return (
      this.timePickerMinute /
      60
    ) * 360;

  }

  selectClockValue(
    value: number,
    event: MouseEvent
  ): void {

    event.stopPropagation();

    if (
      this.timePickerMode ===
      'hour'
    ) {

      this.timePickerHour =
        value;

      setTimeout(() => {

        this.timePickerMode =
          'minute';

        this.updateTimePickerValues();

      }, 150);

    } else {

      this.timePickerMinute =
        value;

    }

  }

  // =========================================================
  // CLOCK DRAGGING
  // =========================================================

  startClockDrag(
    event: MouseEvent | TouchEvent
  ): void {

    this.isClockDragging =
      true;

    this.handleClockPointer(
      event
    );

  }

  onClockDrag(
    event: MouseEvent | TouchEvent
  ): void {

    if (!this.isClockDragging) {
      return;
    }

    this.handleClockPointer(
      event
    );

  }

  stopClockDrag(): void {

    this.isClockDragging =
      false;

  }

  private handleClockPointer(
    event: MouseEvent | TouchEvent
  ): void {

    const element =
      event.currentTarget as HTMLElement;

    if (!element) {
      return;
    }

    const rect =
      element.getBoundingClientRect();

    let clientX = 0;
    let clientY = 0;

    if (
      event instanceof TouchEvent
    ) {

      if (
        !event.touches.length
      ) {
        return;
      }

      clientX =
        event.touches[0].clientX;

      clientY =
        event.touches[0].clientY;

    } else {

      clientX =
        event.clientX;

      clientY =
        event.clientY;

    }

    const cx =
      rect.left +
      rect.width / 2;

    const cy =
      rect.top +
      rect.height / 2;

    const px =
      clientX - cx;

    const py =
      clientY - cy;

    let angle =
      Math.atan2(py, px) *
        180 /
        Math.PI +
      90;

    if (angle < 0) {
      angle += 360;
    }

    if (
      this.timePickerMode ===
      'hour'
    ) {

      const rawHour =
        Math.round(
          angle / 30
        ) % 12 || 12;

      this.timePickerHour =
        rawHour;

    } else {

      const rawMinute =
        Math.round(
          angle / 6
        ) % 60;

      this.timePickerMinute =
        Math.round(
          rawMinute / 5
        ) * 5;

      if (
        this.timePickerMinute >=
        60
      ) {

        this.timePickerMinute =
          0;

      }

    }

  }

  // =========================================================
  // SUBMIT BOOKING
  // =========================================================

  submitBooking(): void {

    if (this.isSubmittingBooking) {
      return;
    }

    /*
     * Only Scrum can create a booking.
     */
    if (!this.isScrum) {

      this.showToast(
        'Only Scrum members can submit equipment bookings.',
        'warning'
      );

      return;

    }

    if (!this.bookingDate) {

      this.showToast(
        'Please select a Booking Date.',
        'error'
      );

      return;

    }

    if (
      this.minBookingDate &&
      this.bookingDate < this.minBookingDate
    ) {

      this.showToast(
        'Past dates are not allowed for equipment booking.',
        'error'
      );

      return;

    }

    if (!this.fromTime) {

      this.showToast(
        'Please select a Start Time.',
        'error'
      );

      return;

    }

    if (!this.toTime) {

      this.showToast(
        'Please select an End Time.',
        'error'
      );

      return;

    }

    const from =
      this.mtpToMinutes(
        this.fromTime
      );

    const to =
      this.mtpToMinutes(
        this.toTime
      );

    if (
      from === null ||
      to === null
    ) {

      this.showToast(
        'Invalid time format. Please re-select the times.',
        'error'
      );

      return;

    }

    if (to <= from) {

      this.showToast(
        'End Time must be after Start Time.',
        'error'
      );

      return;

    }

    const duration =
      to - from;

    if (duration < 5) {

      this.showToast(
        'Minimum reservation time is 5 minutes.',
        'error'
      );

      return;

    }

    if (duration > 240) {

      this.showToast(
        'Maximum reservation time is 4 hours.',
        'error'
      );

      return;

    }

    const hasOverlap =
      this.reservedTimeSlots.some(
        slot => {

          const reservedFrom =
            this.mtpToMinutes(
              slot.from
            );

          const reservedTo =
            this.mtpToMinutes(
              slot.to
            );

          return (
            reservedFrom !== null &&
            reservedTo !== null &&
            from < reservedTo &&
            to > reservedFrom
          );

        }
      );

    if (hasOverlap) {

      this.showToast(
        'Your selected time overlaps with a reserved slot. Please choose a different time.',
        'warning'
      );

      return;

    }

    if (
      !this.selectedEquipment ||
      !this.selectedUnit ||
      !this.selectedEquipmentId
    ) {

      this.showToast(
        'Please select the equipment and equipment unit.',
        'error'
      );

      return;

    }

    const userId =
      Number(
        localStorage.getItem('userId')
      );

    if (!userId) {

      this.showToast(
        'Logged-in trainee information not found.',
        'error'
      );

      return;

    }

    const projectId = this.getProjectId();

    /*
     * Backend booking request.
     */
    const request:
      EquipmentBookingRequestDto = {

      equipmentId:
        this.selectedEquipmentId,

      projectId:
        projectId,

      requestedBy:
        userId,

      bookingDate:
        this.bookingDate,

      fromTime:
      this.convertTo24Hour(this.fromTime),

    toTime:
      this.convertTo24Hour(this.toTime),

      // Purpose is intentionally not made mandatory in Angular.
      // The backend decides whether an empty purpose is accepted.
      purpose:
        this.bookingPurpose.trim(),

      remarks:
        undefined

    };

    console.log('========== EQUIPMENT BOOKING REQUEST ==========');
    console.log('Equipment ID:', this.selectedEquipmentId);
    console.log('Project ID:', projectId);
    console.log('User ID:', userId);
    console.log('Booking Date:', request.bookingDate);
    console.log('From Time:', request.fromTime);
    console.log('To Time:', request.toTime);
    console.log('Purpose:', request.purpose);
    console.log('Full Request Payload:', request);
    console.log('================================================');

    this.isSubmittingBooking = true;

    this.equipmentService
      .createBooking(request)
      .subscribe({

       next: (response) => {

        this.isSubmittingBooking = false;

        console.log(
          'Equipment booking created successfully:',
          response
        );

        // Save these BEFORE resetting the form.
        const equipmentName =
          this.selectedEquipment?.name ||
          'Equipment';

        const bookedDate =
          this.bookingDate;

        const displayDate =
          this.formatBookingDate(
            bookedDate
          );

        // --------------------------------------------------
        // 1. Navigate immediately to My Bookings
        // --------------------------------------------------

        this.showMyBookingsPage();

        // --------------------------------------------------
        // 2. Reset only the booking form state
        // --------------------------------------------------

        this.resetBookingForm();

        // --------------------------------------------------
        // 3. Show success message immediately
        // --------------------------------------------------

        this.showToast(
          `Booking submitted! Your booking for ${equipmentName} on ${displayDate} has been sent for Lab Incharge Approval.`,
          'success'
        );

        // --------------------------------------------------
        // 4. Refresh bookings in the background
        // --------------------------------------------------

        this.loadBookings();

        this.cdr.markForCheck();

      },

        error: (error) => {

          this.isSubmittingBooking = false;

          console.error(
            'Equipment booking creation failed:',
            error
          );

          let message =
            'Unable to submit equipment booking.';

          if (
            error?.status === 409
          ) {

            message =
              'The selected equipment is already booked for this time.';

          } else if (
            error?.status === 400
          ) {

            message =
              'Invalid booking details. Please check your information.';

          } else if (
            error?.status === 403
          ) {

            message =
              'You do not have permission to book equipment.';

          }

          this.showToast(
            message,
            'error'
          );

          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // RESET BOOKING FORM
  // =========================================================

  resetBookingForm(): void {

  this.bookingDate = '';

  this.fromTime = '';
  this.toTime = '';

  this.fromTimeValue = '';
  this.toTimeValue = '';

  this.bookingPurpose = '';

  this.availableTimeSlots = [];
  this.reservedTimeSlots = [];

  this.selectedEquipmentId = null;
  this.selectedEquipmentMasterId = null;

  this.selectedUnit = '';

}

  // =========================================================
  // MY BOOKINGS FILTER
  // =========================================================

  filterBookings(): void {

    const search =
      this.bookingSearch
        .trim()
        .toLowerCase();

    const equipment =
      this.bookingEquipmentFilter
        .toLowerCase();

    const status =
      this.bookingStatusFilter
        .toLowerCase();

    this.filteredBookings =
      this.bookings.filter(
        booking => {

          const matchesSearch =
            !search ||
            booking.id
              .toLowerCase()
              .includes(search) ||
            booking.equipment
              .toLowerCase()
              .includes(search);

          const matchesEquipment =
            this.bookingEquipmentFilter ===
              'All Equipment' ||
            booking.equipment
              .toLowerCase() ===
              equipment;

          const matchesStatus =
            this.bookingStatusFilter ===
              'All Status' ||
            booking.status
              .toLowerCase() ===
              status ||
            (
              status === 'pending' &&
              booking.status
                .toLowerCase() ===
                'approval-pending'
            );

          return (
            matchesSearch &&
            matchesEquipment &&
            matchesStatus
          );

        }
      );

  }

  resetBookingFilters(): void {

    this.bookingSearch =
      '';

    this.bookingEquipmentFilter =
      'All Equipment';

    this.bookingStatusFilter =
      'All Status';

    this.filterBookings();

  }

  // =========================================================
  // VIEW BOOKING DETAILS
  // =========================================================

  viewBookingDetails(
    booking: EquipmentBooking
  ): void {

    this.selectedBooking =
      booking;

    this.currentView =
      'details';

  }

  // =========================================================
  // BOOKING STATUS
  // =========================================================

  getStatusLabel(
    status: EquipmentBooking['status']
  ): string {

    switch (status) {

      case 'approved':
        return 'Approved';

      case 'approval-pending':
      case 'pending':
        return 'Approval Pending';

      case 'rejected':
        return 'Rejected';

      case 'completed':
        return 'Completed';

      case 'cancelled':
        return 'Cancelled';

      default:
        return status;

    }

  }

  canCancel(
    status: EquipmentBooking['status']
  ): boolean {

    return (
      status === 'pending' ||
      status === 'approval-pending'
    );

  }

  // =========================================================
  // CANCEL BOOKING
  // =========================================================

  cancelBooking(
    booking: EquipmentBooking
  ): void {

    if (
      !this.canCancel(
        booking.status
      )
    ) {

      return;

    }

    if (
      !booking.backendBookingId
    ) {

      this.showToast(
        'Unable to identify this booking.',
        'error'
      );

      return;

    }

    const confirmed =
      window.confirm(
        'Are you sure you want to cancel this booking?'
      );

    if (!confirmed) {
      return;
    }

    this.equipmentService
      .deleteBooking(
        booking.backendBookingId
      )
      .subscribe({

        next: () => {

          this.showToast(
            'Equipment slot booking cancelled successfully.',
            'success'
          );

          this.loadBookings();

          this.cdr.markForCheck();

        },

        error: (error) => {

          console.error(
            'Failed to cancel booking:',
            error
          );

          this.showToast(
            'Unable to cancel the booking.',
            'error'
          );

          this.cdr.markForCheck();

        }

      });

  }

  // =========================================================
  // MAP BACKEND BOOKING STATUS
  // =========================================================

  mapBookingStatus(
    status: string
  ): EquipmentBooking['status'] {

    switch (
      status?.toLowerCase()
    ) {

      case 'approved':
        return 'approved';

      case 'approval-pending':
      case 'pending':
        return 'approval-pending';

      case 'rejected':
        return 'rejected';

      case 'completed':
        return 'completed';

      case 'cancelled':
        return 'cancelled';

      default:
        return 'pending';

    }

  }

  // =========================================================
    // TIME HELPERS
    // =========================================================

    private convertTo24Hour(
      time: string
    ): string {

      if (!time) {
        return '';
      }

      const value = time.trim();

      // Already in backend format: HH:mm:ss or HH:mm.
      const backendMatch =
        value.match(
          /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/
        );

      if (backendMatch) {

        const hour = Number(backendMatch[1]);
        const minute = Number(backendMatch[2]);
        const second = Number(backendMatch[3] || '00');

        if (
          hour >= 0 &&
          hour <= 23 &&
          minute >= 0 &&
          minute <= 59 &&
          second >= 0 &&
          second <= 59
        ) {

          return (
            `${String(hour).padStart(2, '0')}:` +
            `${String(minute).padStart(2, '0')}:` +
            `${String(second).padStart(2, '0')}`
          );

        }

        return value;

      }

      // Frontend display format: hh:mm AM/PM.
      const match =
        value.match(
          /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
        );

      if (!match) {
        return value;
      }

      let hour = parseInt(match[1], 10);
      const minute = match[2];
      const ampm = match[3].toUpperCase();

      if (hour < 1 || hour > 12) {
        return value;
      }

      if (ampm === 'AM' && hour === 12) {
        hour = 0;
      }

      if (ampm === 'PM' && hour !== 12) {
        hour += 12;
      }

      return `${String(hour).padStart(2, '0')}:${minute}:00`;
    }

    private mtpToMinutes(
      value: string | null | undefined
    ): number | null {

      if (!value) {
        return null;
      }

      const time = String(value).trim();

      // Backend response: HH:mm:ss or HH:mm.
      const backendMatch =
        time.match(
          /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/
        );

      if (backendMatch) {

        const hour = Number(backendMatch[1]);
        const minute = Number(backendMatch[2]);

        if (
          hour < 0 ||
          hour > 23 ||
          minute < 0 ||
          minute > 59
        ) {
          return null;
        }

        return hour * 60 + minute;
      }

      // Frontend display: hh:mm AM/PM.
      const displayMatch =
        time.match(
          /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
        );

      if (!displayMatch) {
        return null;
      }

      let hour = Number(displayMatch[1]);
      const minute = Number(displayMatch[2]);
      const ampm = displayMatch[3].toUpperCase();

      if (
        hour < 1 ||
        hour > 12 ||
        minute < 0 ||
        minute > 59
      ) {
        return null;
      }

      if (ampm === 'AM' && hour === 12) {
        hour = 0;
      }

      if (ampm === 'PM' && hour !== 12) {
        hour += 12;
      }

      return hour * 60 + minute;
    }

  private parseTime12(
    value: string
  ): {
    hour: number;
    minute: number;
    ampm: 'AM' | 'PM';
  } | null {

    if (!value) {
      return null;
    }

    const time = value.trim();

    const displayMatch =
      time.match(
        /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
      );

    if (displayMatch) {

      const hour = Number(displayMatch[1]);
      const minute = Number(displayMatch[2]);

      if (
        hour < 1 ||
        hour > 12 ||
        minute < 0 ||
        minute > 59
      ) {
        return null;
      }

      return {
        hour,
        minute,
        ampm:
          displayMatch[3].toUpperCase() === 'PM'
            ? 'PM'
            : 'AM'
      };

    }

    const backendMatch =
      time.match(
        /^(\d{1,2}):(\d{2})(?::\d{2})?$/
      );

    if (backendMatch) {

      let hour = Number(backendMatch[1]);
      const minute = Number(backendMatch[2]);

      if (
        hour < 0 ||
        hour > 23 ||
        minute < 0 ||
        minute > 59
      ) {
        return null;
      }

      const ampm = hour >= 12 ? 'PM' : 'AM';
      hour = hour % 12 || 12;

      return {
        hour,
        minute,
        ampm
      };

    }

    return null;

  }

  private formatMinutesToTime(
    minutes: number
  ): string {

    let hour =
      Math.floor(
        minutes / 60
      );

    const minute =
      minutes % 60;

    const ampm =
      hour >= 12
        ? 'PM'
        : 'AM';

    hour =
      hour % 12 || 12;

    return (

      `${String(hour).padStart(2, '0')}:` +

      `${String(minute).padStart(2, '0')} ` +

      ampm

    );

  }

  private getTodayDate(): string {

    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;

  }

  private formatBookingDate(
    value: string
  ): string {

    if (!value) {
      return '—';
    }

    /*
     * Backend dates may already be yyyy-MM-dd.
     * Convert them to the existing UI format:
     * 09-Aug-2026
     */
    const date =
      new Date(
        `${value.substring(0, 10)}T00:00:00`
      );

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {

      return value;

    }

    return date
      .toLocaleDateString(
        'en-GB',
        {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }
      )
      .replace(
        / /g,
        '-'
      );

  }

  private normalizeBackendDate(
    value: string
  ): string {

    if (!value) {
      return '';
    }

    return value.substring(
      0,
      10
    );

  }

  calculateDuration(
    timeSlot: string
  ): string {

    const match =
      timeSlot.match(
        /(\d+):(\d+)\s*(AM|PM)\s*-\s*(\d+):(\d+)\s*(AM|PM)/i
      );

    if (!match) {
      return '—';
    }

    const from =
      this.mtpToMinutes(
        `${match[1]}:${match[2]} ${match[3]}`
      );

    const to =
      this.mtpToMinutes(
        `${match[4]}:${match[5]} ${match[6]}`
      );

    if (
      from === null ||
      to === null
    ) {

      return '—';

    }

    const diff =
      to - from;

    if (diff <= 0) {
      return '—';
    }

    const hours =
      Math.floor(
        diff / 60
      );

    const minutes =
      diff % 60;

    if (
      hours > 0 &&
      minutes > 0
    ) {

      return (
        `${hours}h ${minutes}m`
      );

    }

    if (hours > 0) {

      return (
        `${hours} Hour${hours > 1 ? 's' : ''}`
      );

    }

    return `${minutes} Min`;

  }

  // =========================================================
  // IMAGE HANDLING
  // =========================================================

  handleImageError(
    event: Event
  ): void {

    const image =
      event.target as HTMLImageElement;

    if (image) {

      image.style.display =
        'none';

    }

  }

  // =========================================================
  // TOAST
  // =========================================================

  showToast(
    message: string,
    type:
      | 'success'
      | 'error'
      | 'warning'
  ): void {

    this.toastMessage =
      message;

    this.toastType =
      type;

    if (this.toastTimer) {

      clearTimeout(
        this.toastTimer
      );

    }

    this.toastTimer =
      setTimeout(
        () => {

          this.clearToast();

        },
        5000
      );

  }

  clearToast(): void {

    this.toastMessage =
      '';

  }

  // =========================================================
  // PROJECT ID HELPER
  // =========================================================

  private getProjectId(): number {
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

}