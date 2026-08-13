import { Component, OnInit, OnChanges, SimpleChanges, Input, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { InventoryService } from '../../../../core/services/inventory.service';
import { ComponentInventoryService } from '../../../../core/services/component-inventory.service';

import {
  ComponentRequestDto,
  ComponentRequestItemDto,
  ComponentRequestResponseDto
} from '../../../../core/models/component-inventory';

import { Inventory } from '../../../../core/models/inventory';

interface ComponentItem {
  id: string | number;
  name: string;
  category: string;
  stock: number;
  maxPerRequest: number;
  image: string;
  description: string;
  itemCode?: string;
  make?: string;
  selected?: boolean;
  qty: number;
}

interface CartItem {
  id: string | number;
  name: string;
  quantity: number;
  image: string;
  maxPerRequest: number;
}

interface RequestItem {
  name: string;
  qty: number;
  approvedQty?: number;
}

interface ComponentRequest {
  id: string;
  cartItems: RequestItem[];
  date: string;
  status: string;
  purpose: string;
}

@Component({
  selector: 'app-component-booking',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './component-booking.component.html',
  styleUrl: './component-booking.component.css'
})
export class ComponentBookingComponent implements OnInit, OnChanges {

  @Input() project: any;

  activeTab: 'browse' | 'cart' | 'requests' = 'browse';

  selectedRequest: any = null;
  selectedItemToView: any = null;

  components: ComponentItem[] = [];
  filteredComponents: ComponentItem[] = [];

  searchQuery = '';

  cart: CartItem[] = [];
  cartPurpose = '';

  myRequests: ComponentRequest[] = [];

  constructor(
    private inventoryService: InventoryService,
    private componentInventoryService: ComponentInventoryService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadComponents();
    this.loadRequests();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['project']) {
      this.loadRequests();
      this.cdr.markForCheck();
    }
  }

  loadComponents(): void {
    this.inventoryService.getAllInventory().subscribe({
      next: (items: Inventory[]) => {
        const componentCategories = [
          'Microcontroller',
          'Microprocessor',
          'Wireless',
          'Display',
          'Sensor',
          'Actuator',
          'Connectivity',
          'Component'
        ];

        this.components = (items || [])
          .filter((item: Inventory) => {
            const category = item.itemCategory || '';

            const isComponentCategory =
              componentCategories.includes(category);

            const isNotTool =
              !category.toLowerCase().includes('tool');

            const isNotEquipment =
              category !== 'Equipment';

            return (
              item.itemId !== undefined &&
              item.itemId !== null &&
              (
                isComponentCategory ||
                (isNotTool && isNotEquipment)
              )
            );
          })
          .map((item: Inventory) => {
            return {
              id: item.itemId as number,
              name: item.itemName || 'Unnamed Component',
              category: item.itemCategory || 'Component',
              stock: item.availableQuantity || 0,
              maxPerRequest: item.minimumStock || 2,
              image: 'asset/motherboard.png',
              description:
                item.specification ||
                item.comments ||
                'No description available',
              itemCode: item.itemCode,
              make: item.make,
              qty: 1,
              selected: false
            };
          });

        this.filteredComponents = [
          ...this.components
        ];
        this.cdr.markForCheck();
      },

      error: (err: any) => {
        console.error(
          'Failed to load components:',
          err
        );
        this.cdr.markForCheck();
      }
    });
  }

  loadRequests(): void {
    const projectId = this.getProjectId();

    this.componentInventoryService
      .getRequestsByProjectId(projectId)
      .subscribe({
        next: (requests: ComponentRequestResponseDto[]) => {
          this.myRequests = (requests || []).map(
            (request: ComponentRequestResponseDto) => {
              const itemsArray = request.requestItems || [];

              const cartItems: RequestItem[] = itemsArray.map(
                (item: any) => {
                  return {
                    name: `Item ID: ${item.itemId}`,
                    qty: item.requestedQuantity,
                    approvedQty: item.approvedQuantity
                  };
                }
              );

              return {
                id: `REQ-${request.componentRequestId}`,
                cartItems,
                date: this.formatDate(
                  request.requestDate || request.createdAt
                ),
                status: this.formatStatus(
                  request.approvalStatus
                ),
                purpose:
                  request.remarks ||
                  'No purpose provided'
              };
            }
          );
          this.cdr.markForCheck();
        },

        error: (err: any) => {
          console.error(
            'Failed to load component requests:',
            err
          );
          this.cdr.markForCheck();
        }
      });
  }

  viewDetails(request: any): void {
    this.selectedRequest = request;
  }

  closeDetails(): void {
    this.selectedRequest = null;
  }

  viewItem(item: any): void {
    this.selectedItemToView = item;
  }

  closeItemDetails(): void {
    this.selectedItemToView = null;
  }

  currentStepIndex(status: string): number {
    const currentStatus = (status || '').toLowerCase();

    if (currentStatus === 'approved') {
      return 1;
    }

    if (currentStatus === 'issued') {
      return 2;
    }

    if (currentStatus === 'returned') {
      return 3;
    }

    return 0;
  }

  cancelRequest(id: string): void {
    const confirmCancel = confirm(
      'Are you sure you want to cancel this request?'
    );

    if (!confirmCancel) {
      return;
    }

    const numericId = parseInt(
      id.replace('REQ-', ''),
      10
    );

    this.componentInventoryService
      .deleteComponentRequest(numericId)
      .subscribe({
        next: () => {
          this.loadRequests();
          this.closeDetails();
        },

        error: (err: any) => {
          console.error(
            'Failed to cancel request:',
            err
          );
        }
      });
  }

  switchComponentTab(
    tab: 'browse' | 'cart' | 'requests'
  ): void {
    this.activeTab = tab;
  }

  filterComponents(): void {
    const query = this.searchQuery
      .toLowerCase()
      .trim();

    this.filteredComponents =
      this.components.filter((component) => {
        return (
          component.name
            .toLowerCase()
            .includes(query) ||
          component.category
            .toLowerCase()
            .includes(query) ||
          (component.itemCode || '')
            .toLowerCase()
            .includes(query) ||
          (component.make || '')
            .toLowerCase()
            .includes(query)
        );
      });
  }

  get selectedCount(): number {
    return this.filteredComponents.filter(
      component => component.selected
    ).length;
  }

  get isAllSelected(): boolean {
    return (
      this.filteredComponents.length > 0 &&
      this.filteredComponents.every(
        component => component.selected
      )
    );
  }

  toggleSelectAll(event: Event): void {
    const checked =
      (event.target as HTMLInputElement).checked;

    this.filteredComponents.forEach(
      component => component.selected = checked
    );
  }

  clearSelection(): void {
    this.components.forEach(
      component => component.selected = false
    );

    this.filteredComponents.forEach(
      component => component.selected = false
    );
  }

  adjustQty(
    component: ComponentItem,
    change: number
  ): void {
    if (component.qty === undefined || component.qty === null) {
      component.qty = 1;
    }

    const newQty = component.qty + change;

    if (newQty >= 1) {
      component.qty = newQty;
    }
  }

  addComponentToCart(
    component: ComponentItem
  ): void {
    const existing = this.cart.find(
      item => item.id === component.id
    );

    const addQty = component.qty || 1;

    if (existing) {
      existing.quantity =
        existing.quantity + addQty;
    } else {
      this.cart.push({
        id: component.id,
        name: component.name,
        image: component.image,
        quantity: addQty,
        maxPerRequest: component.maxPerRequest
      });
    }

    component.selected = false;
    component.qty = 1;
  }

  addSelectedComponentsToCart(): void {
    const selected =
      this.filteredComponents.filter(
        component => component.selected
      );

    selected.forEach((component) => {
      this.addComponentToCart(component);
    });
  }

  get cartTotalTypes(): number {
    return this.cart.length;
  }

  get cartTotalQuantity(): number {
    return this.cart.reduce(
      (sum, item) => sum + item.quantity,
      0
    );
  }

  updateCartQty(
    id: string | number,
    qty: number
  ): void {
    const item = this.cart.find(
      cartItem => cartItem.id === id
    );

    if (item && qty >= 1) {
      item.quantity = qty;
    }
  }

  removeFromCart(
    id: string | number
  ): void {
    this.cart = this.cart.filter(
      item => item.id !== id
    );
  }

  clearCart(): void {
    this.cart = [];
    this.cartPurpose = '';
  }

  // submitComponentRequest(): void {
  //   if (this.cart.length === 0) {
  //     return;
  //   }

  //   const projectId = this.getProjectId();

  //   const userId = parseInt(
  //     localStorage.getItem('userId') || '1',
  //     10
  //   );

  //   const facultyId= this.project?.facultyId;

  //   const requestItems: ComponentRequestItemDto[] =
  //     this.cart.map((cartItem) => {
  //       return {
  //         itemId:
  //           typeof cartItem.id === 'string'
  //             ? parseInt(cartItem.id, 10)
  //             : cartItem.id,
  //         requestedQuantity: cartItem.quantity
  //       };
  //     });

  //   const requestDto: ComponentRequestDto = {
  //     projectId,
  //     requestedBy: userId,
  //     facultyId,
  //     remarks:
  //       this.cartPurpose ||
  //       'No purpose provided',
  //     requestItems
  //   };

  //   this.componentInventoryService
  //     .createComponentRequest(requestDto)
  //     .subscribe({
  //       next: () => {
  //         this.clearCart();
  //         this.loadRequests();
  //         this.switchComponentTab('requests');
  //       },

  //       error: (err: any) => {
  //         console.error(
  //           'Failed to submit component request:',
  //           err
  //         );
  //       }
  //     });
  // }
submitComponentRequest(): void {

  if (this.cart.length === 0) {
    alert('Please add at least one component.');
    return;
  }

  const projectId = this.getProjectId();

  const userId = Number(
    localStorage.getItem('userId')
  );

  if (!userId) {
    alert('User ID not found.');
    return;
  }

  console.log('Project Object:', this.project);

  const facultyId =
    this.project?.facultyId;

  if (!facultyId) {
    alert('Faculty ID is missing from project.');
    console.error('Project:', this.project);
    return;
  }

  const requestItems: ComponentRequestItemDto[] =
    this.cart.map((cartItem) => ({
      itemId: Number(cartItem.id),
      requestedQuantity: cartItem.quantity
    }));

  const requestDto: ComponentRequestDto = {
    projectId,
    requestedBy: userId,
    facultyId,
    remarks: this.cartPurpose || 'No purpose provided',
    requestItems
  };

  console.log(
    'REQUEST DTO:',
    JSON.stringify(requestDto, null, 2)
  );

  this.componentInventoryService
    .createComponentRequest(requestDto)
    .subscribe({
      next: () => {

        alert('Request Submitted Successfully');

        this.clearCart();
        this.loadRequests();
        this.switchComponentTab('requests');
      },

      error: (err: any) => {

        console.error(
          'Failed to submit component request:',
          err
        );

        console.error(
          'Response:',
          err.error
        );

        alert(
          err.error?.message ||
          'Failed to submit component request'
        );
      }
    });
}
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

  private formatStatus(
    status?: string | null
  ): string {
    if (!status) {
      return 'Pending';
    }

    return (
      status.charAt(0).toUpperCase() +
      status.slice(1).toLowerCase()
    );
  }

  private formatDate(
    dateValue: any
  ): string {
    if (!dateValue) {
      return 'N/A';
    }

    return new Date(dateValue).toLocaleDateString(
      'en-GB',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }
    );
  }

} 