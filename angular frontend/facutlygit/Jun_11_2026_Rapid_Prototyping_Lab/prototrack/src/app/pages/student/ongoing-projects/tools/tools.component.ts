import { Component, OnInit, OnChanges, SimpleChanges, Input, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, map } from 'rxjs';

import { InventoryService } from '../../../../core/services/inventory.service';
import { ToolInventoryService } from '../../../../core/services/tool-inventory.service';

import {
  ToolRequestDto,
  ToolRequestItemDto,
  ToolRequestResponseDto
} from '../../../../core/models/tool-inventory';

import { Inventory } from '../../../../core/models/inventory';

interface ToolItem {
  id: number;
  name: string;
  category: string;
  available: number;
  maxPerRequest: number;
  image: string;
  description: string;
  itemCode?: string;
  make?: string;
  selected: boolean;
  qty: number;
}

interface CartItem {
  id: number;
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

interface ToolRequest {
  toolRequestId: number;
  id: string;
  cartItems: RequestItem[];
  date: string;
  status: string;
  purpose: string;
}

@Component({
  selector: 'app-tools',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.css'
})
export class ToolsComponent implements OnInit, OnChanges {

  @Input() project: any;

  activeTab: 'browse' | 'cart' | 'requests' = 'browse';

  selectedRequest: ToolRequest | null = null;
  selectedItemToView: ToolItem | null = null;

  tools: ToolItem[] = [];
  filteredTools: ToolItem[] = [];

  searchQuery = '';

  cart: CartItem[] = [];
  cartPurpose = '';

  myRequests: ToolRequest[] = [];

  submittingRequest = false;

  constructor(
    private inventoryService: InventoryService,
    private toolInventoryService: ToolInventoryService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadTools();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['project']) {
      this.loadRequests();
      this.cdr.markForCheck();
    }
  }

  // =====================================================
  // LOAD TOOLS
  // =====================================================

  loadTools(): void {
    this.inventoryService.getAllInventory().subscribe({
      next: (items: Inventory[]) => {
        const toolCategories = [
          'Equipment',
          'Assembly',
          'Testing & Measurement',
          'Hand Tools',
          'Tool'
        ];

        this.tools = (items || [])
          .filter((item: Inventory) => {
            const category = item.itemCategory || '';

            const isToolCategory =
              toolCategories.includes(category);

            const hasToolKeyword =
              category.toLowerCase().includes('tool');

            return (
              item.itemId !== undefined &&
              item.itemId !== null &&
              (isToolCategory || hasToolKeyword)
            );
          })
          .map((item: Inventory) => ({
            id: item.itemId as number,
            name: item.itemName || 'Unnamed Tool',
            category: item.itemCategory || 'Tool',
            available: item.availableQuantity ?? 0,
            maxPerRequest: 1,
            image: 'asset/tools.png',
            description:
              item.specification ||
              item.comments ||
              'No description available',
            itemCode: item.itemCode,
            make: item.make,
            qty: 1,
            selected: false
          }));

        this.filteredTools = [...this.tools];

        // Load requests after tools are ready
        this.loadRequests();
        this.cdr.markForCheck();
      },

      error: (err: any) => {
        console.error('Failed to load tools:', err);
        this.loadRequests();
        this.cdr.markForCheck();
      }
    });
  }

  // =====================================================
  // LOAD REQUESTS
  // =====================================================

  loadRequests(): void {
    const projectId = this.getProjectId();

    this.toolInventoryService
      .getToolRequests({ projectId })
      .subscribe({
        next: (requests: ToolRequestResponseDto[]) => {
          const requestList = requests || [];

          if (requestList.length === 0) {
            this.myRequests = [];
            return;
          }

          const requestObservables = requestList.map(
            (request: ToolRequestResponseDto) =>
              this.toolInventoryService
                .getByToolRequestId(request.toolRequestId)
                .pipe(
                  map((items: any) => {
                    const requestItems =
                      Array.isArray(items)
                        ? items
                        : items?.items ||
                          items?.requestItems ||
                          [];

                    const cartItems: RequestItem[] =
                      (requestItems || []).map((item: any) => {
                        const foundTool = this.tools.find(
                          tool =>
                            Number(tool.id) ===
                            Number(item.itemId)
                        );

                        return {
                          name: foundTool
                            ? foundTool.name
                            : `Tool ID: ${item.itemId}`,
                          qty: item.requestedQuantity,
                          approvedQty: item.approvedQuantity
                        };
                      });

                    const mapped: ToolRequest = {
                      toolRequestId: request.toolRequestId,
                      id: `T-REQ-${request.toolRequestId}`,
                      cartItems,
                      date: this.formatDate(
                        request.requestDate || new Date()
                      ),
                      status: this.formatStatus(
                        request.approvalStatus
                      ),
                      purpose:
                        request.remarks ||
                        'No purpose provided'
                    };

                    return mapped;
                  })
                )
          );

          forkJoin(requestObservables).subscribe({
            next: (mappedRequests: ToolRequest[]) => {
              this.myRequests = mappedRequests;
            },

            error: (err: any) => {
              console.error(
                'Failed to load tool request details:',
                err
              );
            }
          });
        },

        error: (err: any) => {
          console.error('Failed to load tool requests:', err);
        }
      });
  }

  // =====================================================
  // DETAIL MODALS
  // =====================================================

  viewDetails(request: ToolRequest): void {
    this.selectedRequest = request;
  }

  closeDetails(): void {
    this.selectedRequest = null;
  }

  viewItem(item: ToolItem): void {
    this.selectedItemToView = item;
  }

  closeItemDetails(): void {
    this.selectedItemToView = null;
  }

  // =====================================================
  // STATUS STEP
  // =====================================================

  currentStepIndex(status: string): number {
    const currentStatus = (status || '').toLowerCase();

    if (currentStatus === 'borrowed') {
      return 1;
    }

    if (currentStatus === 'returned') {
      return 2;
    }

    return 0;
  }

  // =====================================================
  // CANCEL REQUEST
  // =====================================================

  cancelRequest(id: string): void {
    const confirmCancel = confirm(
      'Are you sure you want to cancel this request?'
    );

    if (!confirmCancel) {
      return;
    }

    const numericId = parseInt(id.replace('T-REQ-', ''), 10);

    this.toolInventoryService
      .deleteToolRequest(numericId)
      .subscribe({
        next: () => {
          this.loadRequests();
          this.closeDetails();
        },

        error: (err: any) => {
          console.error('Failed to cancel request:', err);
        }
      });
  }

  // =====================================================
  // TABS
  // =====================================================

  switchToolTab(tab: 'browse' | 'cart' | 'requests'): void {
    this.activeTab = tab;
  }

  // =====================================================
  // SEARCH / FILTER
  // =====================================================

  filterTools(): void {
    const query = this.searchQuery.toLowerCase().trim();

    if (!query) {
      this.filteredTools = [...this.tools];
      return;
    }

    this.filteredTools = this.tools.filter(tool =>
      tool.name.toLowerCase().includes(query) ||
      tool.category.toLowerCase().includes(query) ||
      (tool.itemCode || '').toLowerCase().includes(query) ||
      (tool.make || '').toLowerCase().includes(query)
    );
  }

  // =====================================================
  // SELECTION
  // =====================================================

  get selectedCount(): number {
    return this.filteredTools.filter(tool => tool.selected).length;
  }

  get isAllSelected(): boolean {
    return (
      this.filteredTools.length > 0 &&
      this.filteredTools.every(tool => tool.selected)
    );
  }

  toggleSelectAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;

    this.filteredTools.forEach(tool => (tool.selected = checked));
  }

  clearToolSelection(): void {
    this.tools.forEach(tool => (tool.selected = false));
    this.filteredTools.forEach(tool => (tool.selected = false));
  }

  // =====================================================
  // QUANTITY
  // =====================================================

  adjustQty(tool: ToolItem, change: number): void {
    tool.qty = tool.qty || 1;

    const newQty = tool.qty + change;

    tool.qty = Math.max(1, newQty);
  }

  // =====================================================
  // CART
  // =====================================================

  addToolToCart(tool: ToolItem): void {
    const existing = this.cart.find(item => item.id === tool.id);

    const addQty = tool.qty || 1;

    if (existing) {
      existing.quantity = existing.quantity + addQty;
    } else {
      this.cart.push({
        id: tool.id,
        name: tool.name,
        image: tool.image,
        quantity: addQty,
        maxPerRequest: tool.maxPerRequest
      });
    }

    tool.selected = false;
    tool.qty = 1;
  }

  addSelectedToolsToCart(): void {
    const selected = this.filteredTools.filter(tool => tool.selected);

    selected.forEach(tool => this.addToolToCart(tool));
  }

  get cartTotalTypes(): number {
    return this.cart.length;
  }

  get cartTotalQuantity(): number {
    return this.cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  updateCartQty(id: number, qty: number): void {
    const item = this.cart.find(cartItem => cartItem.id === id);

    if (!item) {
      return;
    }

    item.quantity = Math.max(1, qty);
  }

  removeFromCart(id: number): void {
    this.cart = this.cart.filter(item => item.id !== id);
  }

  clearCart(): void {
    this.cart = [];
    this.cartPurpose = '';
  }

  // =====================================================
  // SUBMIT REQUEST (single API call)
  // =====================================================

  submitToolRequest(): void {
    if (this.cart.length === 0) {
      alert('Please add at least one tool.');
      return;
    }

    if (this.submittingRequest) {
      return;
    }

    const projectId = this.getProjectId();

    const userId = Number(localStorage.getItem('userId')) || 1;

    const defaultReturnDate = new Date();
    defaultReturnDate.setDate(defaultReturnDate.getDate() + 7);

    const items: ToolRequestItemDto[] = this.cart.map(cartItem => ({
      itemId: Number(cartItem.id),
      requestedQuantity: cartItem.quantity
    }));

    const requestDto: ToolRequestDto = {
      projectId,
      requestedBy: userId,
      expectedReturnDate:
        defaultReturnDate.toISOString().split('T')[0],
      remarks: this.cartPurpose || 'No purpose provided',
      items
    };

    console.log('TOOL REQUEST DTO:', JSON.stringify(requestDto, null, 2));

    this.submittingRequest = true;

    this.toolInventoryService
      .createToolRequest(requestDto)
      .subscribe({
        next: () => {
          this.submittingRequest = false;

          alert('Tool Request Submitted Successfully');

          this.clearCart();
          this.loadRequests();
          this.switchToolTab('requests');
          this.cdr.markForCheck();
        },

        error: (err: any) => {
          this.submittingRequest = false;

          console.error('Failed to submit tool request:', err);
          console.error('Response:', err.error);

          const backendMessage =
            typeof err.error === 'string'
              ? err.error
              : err.error?.message || err.error?.error || err.message;

          alert(
            backendMessage || 'Failed to submit tool request. Please check available quantity and details.'
          );

          this.cdr.markForCheck();
        }
      });
  }

  // =====================================================
  // HELPERS
  // =====================================================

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

  private formatStatus(status?: string | null): string {
    if (!status) {
      return 'Pending';
    }

    return (
      status.charAt(0).toUpperCase() +
      status.slice(1).toLowerCase()
    );
  }

  private formatDate(value: any): string {
    if (!value) {
      return 'N/A';
    }

    return new Date(value).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }
}