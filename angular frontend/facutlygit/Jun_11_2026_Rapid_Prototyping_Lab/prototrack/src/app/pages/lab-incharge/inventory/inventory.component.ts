// import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormsModule } from '@angular/forms';
// import { RouterModule } from '@angular/router';
// import { finalize } from 'rxjs/operators';
// import { forkJoin } from 'rxjs';

// // Import the Inventory Service and Model
// import { InventoryService } from '../../../core/services/inventory.service';
// import { Inventory, BulkUploadResponse } from '../../../core/models/inventory';

// // Import Equipment Service and Models
// import { EquipmentService } from '../../../core/services/equipment.service';
// import { EquipmentResponseDto, EquipmentMasterResponseDto } from '../../../core/models/equipment';

// // Interface matching your existing structure but using backend fields
// export interface Asset {
//   id: number; // Maps to itemId or equipmentId
//   assetName: string; // Maps to itemName or equipmentName
//   category: string; // Maps to itemCategory or equipmentType
//   make: string;
//   specification: string;
//   cost: number | string;
//   returnTimeline: string;
//   total: number; // Maps to totalQuantity or count of equipment
//   available: number; // Maps to availableQuantity or available equipment count
//   issued: number; // Calculated: total - available
//   componentType: string;
//   lab: string;
//   cupboard: string;
//   shelf1: string;
//   count1: number | string; // Maps to shelf1Count
//   shelf2: string;
//   count2: number | string; // Maps to shelf2Count
//   purpose: string;
//   comments: string;
//   remarks: string;
//   status: string;
//   minQty?: number; // Maps to minimumStock
//   itemCode?: string;
//   unit?: string;
//   itemImage?: string | Blob;
//   createdAt?: string;
//   updatedAt?: string;
//   // Equipment specific fields
//   assetCode?: string;
//   serialNumber?: string;
//   bookingStatus?: string;
//   maintenanceStatus?: string;
//   location?: string;
//   purchaseDate?: string;
//   equipmentMasterId?: number;
//   sourceType?: 'inventory' | 'equipment'; // To track the source
// }

// @Component({
//   selector: 'app-inventory',
//   standalone: true,
//   imports: [CommonModule, FormsModule, RouterModule],
//   templateUrl: './inventory.component.html',
//   styleUrls: ['./inventory.component.css']
// })
// export class InventoryComponent implements OnInit, OnDestroy {
//   // Data
//   inventory: Asset[] = [];
//   filteredInventory: Asset[] = [];
  
//   // UI State
//   currentPage = 1;
//   rowsPerPage = 10;
//   selectedCategory = 'Component';
//   activeQuickFilter = 'All';
//   currentSearchTerm = '';
//   editingAssetId: number | null = null;
//   selectedExport = 'all';

//   // Loading States
//   isLoading = false;
//   isSubmitting = false;
//   isDeleting = false;

//   // Modal States
//   isAddModalOpen = false;
//   isViewModalOpen = false;
//   isEditModalOpen = false;
//   isBulkUploadModalOpen = false;
//   isDeleteModalOpen = false;
//   isExportModalOpen = false;

//   // Sidebar State
//   isSidebarOpen = false;

//   // Filters
//   searchText = '';
//   categoryFilter = '';
//   statusFilter = '';

//   // View/Edit Asset Data
//   viewAsset: Asset | null = null;
//   editAsset: Asset | null = null;
//   deleteAssetName = '';

//   // Form Data for Add Asset
//   newAsset = this.getEmptyAsset();

//   // File upload
//   selectedFile: File | null = null;
//   bulkUploadFile: File | null = null;

//   // Store raw data for reference
//   rawInventoryData: Inventory[] = [];
//   rawEquipmentData: EquipmentResponseDto[] = [];
//   rawEquipmentMasterData: EquipmentMasterResponseDto[] = [];

//   constructor(
//     private inventoryService: InventoryService,
//     private equipmentService: EquipmentService
//   ) {}

//   ngOnInit() {
//     this.loadAllAssets();
//   }

//   ngOnDestroy() {
//     // Cleanup if needed
//   }

//   // =====================================================
//   // LOAD ALL ASSETS FROM BOTH SERVICES
//   // =====================================================

//   loadAllAssets() {
//     this.isLoading = true;
    
//     // Fetch from both services in parallel
//     forkJoin({
//       inventory: this.inventoryService.getAllInventory(),
//       equipment: this.equipmentService.getEquipments(),
//       equipmentMasters: this.equipmentService.getEquipmentMasters()
//     })
//     .pipe(finalize(() => this.isLoading = false))
//     .subscribe({
//       next: (result) => {
//         this.rawInventoryData = result.inventory;
//         this.rawEquipmentData = result.equipment;
//         this.rawEquipmentMasterData = result.equipmentMasters;
        
//         // Map and combine all assets
//         const inventoryAssets = result.inventory.map(item => this.mapInventoryToAsset(item));
//         const equipmentAssets = result.equipment.map(item => this.mapEquipmentToAsset(item, result.equipmentMasters));
        
//         // Combine both arrays
//         this.inventory = [...inventoryAssets, ...equipmentAssets];
//         this.filteredInventory = [...this.inventory];
        
//         this.updateStats();
//         this.showToast(`Loaded ${inventoryAssets.length} inventory items and ${equipmentAssets.length} equipment items`, 'success');
//       },
//       error: (error) => {
//         console.error('Error loading assets:', error);
//         this.showToast('Failed to load assets. Please try again.', 'error');
//         this.inventory = [];
//         this.filteredInventory = [];
//       }
//     });
//   }

//   // =====================================================
//   // MAP BACKEND DTO TO FRONTEND INTERFACE
//   // =====================================================

//   mapInventoryToAsset(item: Inventory): Asset {
//     // Calculate issued quantity
//     const total = item.totalQuantity || 0;
//     const available = item.availableQuantity || 0;
//     const issued = total - available;

//     // Get remarks safely
//     const remarks = (item as any).remarks || item.comments || '';

//     // Determine status if not provided
//     let status = item.status || 'Available';
//     if (item.itemCategory === 'Equipment') {
//       // Equipment status logic - could be based on remarks or a separate field
//       if (remarks && (remarks.toLowerCase().includes('maintenance') || 
//           remarks.toLowerCase().includes('repair'))) {
//         status = 'Maintenance';
//       } else if (available === 0) {
//         status = 'Out of Stock';
//       } else {
//         status = 'Available';
//       }
//     } else {
//       if (available === 0) {
//         status = 'Out of Stock';
//       } else if (item.minimumStock && available <= item.minimumStock) {
//         status = 'Low Stock';
//       } else {
//         status = 'Available';
//       }
//     }

//     return {
//       id: item.itemId || 0,
//       assetName: item.itemName || '',
//       category: item.itemCategory || 'Component',
//       make: item.make || '',
//       specification: item.specification || '',
//       cost: item.cost || '',
//       returnTimeline: item.returnTimeline || 'Daily',
//       total: total,
//       available: available,
//       issued: issued,
//       componentType: item.itemCategory || 'Component',
//       lab: item.lab || '',
//       cupboard: item.cupboard || '',
//       shelf1: item.shelf1 || '',
//       count1: item.shelf1Count || '',
//       shelf2: item.shelf2 || '',
//       count2: item.shelf2Count || '',
//       purpose: item.purpose || '',
//       comments: item.comments || '',
//       remarks: remarks,
//       status: status,
//       minQty: item.minimumStock || 0,
//       itemCode: item.itemCode,
//       unit: item.unit,
//       itemImage: item.itemImage,
//       createdAt: item.createdAt,
//       updatedAt: item.updatedAt,
//       sourceType: 'inventory'
//     };
//   }

//   mapEquipmentToAsset(equipment: EquipmentResponseDto, masters: EquipmentMasterResponseDto[]): Asset {
//     // Find the master to get additional details
//     const master = masters.find(m => m.equipmentMasterId === equipment.equipmentMasterId);
    
//     // Determine status based on booking and maintenance status
//     let status = 'Available';
//     if (equipment.maintenanceStatus?.toLowerCase() === 'maintenance') {
//       status = 'Maintenance';
//     } else if (equipment.bookingStatus?.toLowerCase() === 'booked') {
//       status = 'Issued';
//     } else if (equipment.bookingStatus?.toLowerCase() === 'available') {
//       status = 'Available';
//     }

//     return {
//       id: equipment.equipmentId,
//       assetName: equipment.equipmentName || master?.equipmentName || 'Unknown Equipment',
//       category: 'Equipment',
//       make: master?.make || equipment.equipmentName || '',
//       specification: master?.specification || equipment.serialNumber || '',
//       cost: master?.cost || '',
//       returnTimeline: 'Project Completion',
//       total: 1, // Each equipment is a single unit
//       available: equipment.bookingStatus?.toLowerCase() === 'available' ? 1 : 0,
//       issued: equipment.bookingStatus?.toLowerCase() === 'booked' ? 1 : 0,
//       componentType: 'Equipment',
//       lab: master?.lab || equipment.location || '',
//       cupboard: '',
//       shelf1: '',
//       count1: '',
//       shelf2: '',
//       count2: '',
//       purpose: '',
//       comments: '',
//       remarks: equipment.remarks || master?.remarks || '',
//       status: status,
//       minQty: 0,
//       itemCode: equipment.assetCode || equipment.serialNumber || `EQ-${equipment.equipmentId}`,
//       unit: 'unit',
//       itemImage: master?.equipmentImage,
//       createdAt: equipment.createdAt,
//       updatedAt: equipment.createdAt,
//       // Equipment specific fields
//       assetCode: equipment.assetCode,
//       serialNumber: equipment.serialNumber,
//       bookingStatus: equipment.bookingStatus,
//       maintenanceStatus: equipment.maintenanceStatus,
//       location: equipment.location,
//       purchaseDate: equipment.purchaseDate,
//       equipmentMasterId: equipment.equipmentMasterId,
//       sourceType: 'equipment'
//     };
//   }

//   // =====================================================
//   // MAP FRONTEND ASSET TO BACKEND DTO (for Inventory)
//   // =====================================================

//   mapAssetToInventory(asset: Asset): Inventory {
//     const invData: Inventory = {
//       itemCode: asset.itemCode || `ITEM-${Date.now()}`,
//       itemName: asset.assetName,
//       itemCategory: asset.category,
//       make: asset.make || '',
//       specification: asset.specification || '',
//       cost: typeof asset.cost === 'string' ? parseFloat(asset.cost) || 0 : asset.cost || 0,
//       returnTimeline: asset.returnTimeline || '',
//       totalQuantity: asset.total,
//       availableQuantity: asset.available,
//       minimumStock: asset.minQty || 0,
//       unit: asset.unit || 'nos',
//       lab: asset.lab || '',
//       cupboard: asset.cupboard || '',
//       shelf1: asset.shelf1 || '',
//       shelf1Count: typeof asset.count1 === 'string' ? parseInt(asset.count1) || 0 : asset.count1 || 0,
//       shelf2: asset.shelf2 || '',
//       shelf2Count: typeof asset.count2 === 'string' ? parseInt(asset.count2) || 0 : asset.count2 || 0,
//       purpose: asset.purpose || '',
//       comments: asset.comments || '',
//       itemImage: asset.itemImage,
//       status: asset.status,
//       createdAt: asset.createdAt || '',
//       updatedAt: asset.updatedAt || ''
//     };

//     if (asset.id && asset.id > 0) {
//       invData.itemId = asset.id;
//     }

//     return invData;
//   }

//   // =====================================================
//   // HELPERS
//   // =====================================================

//   getEmptyAsset(): Asset {
//     return {
//       id: 0,
//       assetName: '',
//       category: 'Component',
//       make: '',
//       specification: '',
//       cost: '',
//       returnTimeline: 'Daily',
//       total: 0,
//       available: 0,
//       issued: 0,
//       componentType: '',
//       lab: 'IoT Lab',
//       cupboard: '',
//       shelf1: '',
//       count1: '',
//       shelf2: '',
//       count2: '',
//       purpose: '',
//       comments: '',
//       remarks: '',
//       status: 'Available',
//       minQty: 0,
//       itemCode: '',
//       unit: 'nos',
//       sourceType: 'inventory'
//     };
//   }

//   getStatusBadge(status: string): string {
//     const classes: Record<string, string> = {
//       'Available': 'available',
//       'Low Stock': 'low',
//       'Issued': 'issued',
//       'Maintenance': 'maintenance',
//       'Out of Stock': 'out'
//     };
//     return classes[status] || '';
//   }

//   getCategoryBadge(category: string): string {
//     return category.toLowerCase();
//   }

//   getStatusClass(status: string): string {
//     const classes: Record<string, string> = {
//       'Available': 'status-available',
//       'Low Stock': 'status-low',
//       'Out of Stock': 'status-out',
//       'Maintenance': 'status-maintenance'
//     };
//     return classes[status] || '';
//   }

//   getCategoryClass(category: string): string {
//     const classes: Record<string, string> = {
//       'Component': 'category-component',
//       'Tool': 'category-tool',
//       'Equipment': 'category-equipment'
//     };
//     return classes[category] || '';
//   }

//   highlightText(text: string, searchTerm: string): string {
//     if (!searchTerm || searchTerm.trim() === '') {
//       return text;
//     }
//     const regex = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
//     return text.replace(regex, '<span class="search-highlight">$1</span>');
//   }

//   // =====================================================
//   // STATISTICS
//   // =====================================================

//   updateStats() {
//     // These will be used in the template via getter methods
//   }

//   getTotalInventory(): number {
//     return this.inventory.reduce((sum, item) => sum + item.total, 0);
//   }

//   getAvailableInventory(): number {
//     return this.inventory.reduce((sum, item) => sum + item.available, 0);
//   }

//   getIssuedInventory(): number {
//     return this.inventory.reduce((sum, item) => sum + item.issued, 0);
//   }

//   getLowStockCount(): number {
//     return this.inventory.filter(item => 
//       item.status === 'Low Stock' && item.category !== 'Equipment'
//     ).length;
//   }

//   getComponentTotal(): number {
//     return this.inventory.filter(i => i.category === 'Component').reduce((s, i) => s + i.total, 0);
//   }

//   getToolTotal(): number {
//     return this.inventory.filter(i => i.category === 'Tool').reduce((s, i) => s + i.total, 0);
//   }

//   getEquipmentTotal(): number {
//     return this.inventory.filter(i => i.category === 'Equipment').length;
//   }

//   getAvailableComponents(): number {
//     return this.inventory.filter(i => i.category === 'Component').reduce((s, i) => s + i.available, 0);
//   }

//   getAvailableTools(): number {
//     return this.inventory.filter(i => i.category === 'Tool').reduce((s, i) => s + i.available, 0);
//   }

//   getAvailableEquipments(): number {
//     return this.inventory.filter(i => i.category === 'Equipment' && i.available === 1).length;
//   }

//   getIssuedComponents(): number {
//     return this.inventory.filter(i => i.category === 'Component').reduce((s, i) => s + i.issued, 0);
//   }

//   getIssuedTools(): number {
//     return this.inventory.filter(i => i.category === 'Tool').reduce((s, i) => s + i.issued, 0);
//   }

//   getIssuedEquipments(): number {
//     return this.inventory.filter(i => i.category === 'Equipment' && i.status === 'Issued').length;
//   }

//   getLowComponents(): number {
//     return this.inventory.filter(i => i.category === 'Component' && i.status === 'Low Stock').length;
//   }

//   getLowTools(): number {
//     return this.inventory.filter(i => i.category === 'Tool' && i.status === 'Low Stock').length;
//   }

//   // =====================================================
//   // FILTERING & SEARCH
//   // =====================================================

//   applyFilters() {
//     const searchText = this.searchText.toLowerCase().trim();
//     const category = this.categoryFilter;
//     const status = this.statusFilter;

//     this.filteredInventory = this.inventory.filter(asset => {
//       const matchesSearch = asset.assetName.toLowerCase().includes(searchText) ||
//         asset.make.toLowerCase().includes(searchText) ||
//         asset.specification.toLowerCase().includes(searchText) ||
//         (asset.itemCode && asset.itemCode.toLowerCase().includes(searchText)) ||
//         (asset.assetCode && asset.assetCode.toLowerCase().includes(searchText)) ||
//         (asset.serialNumber && asset.serialNumber.toLowerCase().includes(searchText));

//       const matchesCategory = category === '' || asset.category === category;
//       const matchesStatus = status === '' || asset.status === status;

//       let matchesQuick = true;
//       switch (this.activeQuickFilter) {
//         case 'Components': matchesQuick = asset.category === 'Component'; break;
//         case 'Tools': matchesQuick = asset.category === 'Tool'; break;
//         case 'Equipments': matchesQuick = asset.category === 'Equipment'; break;
//         case 'Low Stock': matchesQuick = asset.status === 'Low Stock'; break;
//         case 'Out of Stock': matchesQuick = asset.status === 'Out of Stock'; break;
//         case 'Maintenance': matchesQuick = asset.status === 'Maintenance'; break;
//         default: matchesQuick = true;
//       }

//       return matchesSearch && matchesCategory && matchesStatus && matchesQuick;
//     });

//     this.currentSearchTerm = searchText;
//     this.currentPage = 1;
//   }

//   onSearch() {
//     this.applyFilters();
//   }

//   onCategoryFilterChange() {
//     this.applyFilters();
//   }

//   onStatusFilterChange() {
//     this.applyFilters();
//   }

//   setQuickFilter(filter: string) {
//     this.activeQuickFilter = filter;
//     this.applyFilters();
//   }

//   resetFilters() {
//     this.searchText = '';
//     this.currentSearchTerm = '';
//     this.categoryFilter = '';
//     this.statusFilter = '';
//     this.activeQuickFilter = 'All';
//     this.filteredInventory = [...this.inventory];
//     this.currentPage = 1;
//   }

//   // =====================================================
//   // PAGINATION
//   // =====================================================

//   getPaginatedData(): Asset[] {
//     const start = (this.currentPage - 1) * this.rowsPerPage;
//     const end = Math.min(start + this.rowsPerPage, this.filteredInventory.length);
//     return this.filteredInventory.slice(start, end);
//   }

//   getTotalPages(): number {
//     return Math.ceil(this.filteredInventory.length / this.rowsPerPage);
//   }

//   getStartIndex(): number {
//     return this.filteredInventory.length === 0 ? 0 : (this.currentPage - 1) * this.rowsPerPage + 1;
//   }

//   getEndIndex(): number {
//     return Math.min(this.currentPage * this.rowsPerPage, this.filteredInventory.length);
//   }

//   prevPage() {
//     if (this.currentPage > 1) {
//       this.currentPage--;
//     }
//   }

//   nextPage() {
//     if (this.currentPage < this.getTotalPages()) {
//       this.currentPage++;
//     }
//   }

//   // =====================================================
//   // MODAL CONTROLS
//   // =====================================================

//   openModal(modalType: string) {
//     switch(modalType) {
//       case 'add':
//         this.isAddModalOpen = true;
//         break;
//       case 'view':
//         this.isViewModalOpen = true;
//         break;
//       case 'edit':
//         this.isEditModalOpen = true;
//         break;
//       case 'bulk':
//         this.isBulkUploadModalOpen = true;
//         break;
//       case 'delete':
//         this.isDeleteModalOpen = true;
//         break;
//       case 'export':
//         this.isExportModalOpen = true;
//         break;
//     }
//     document.body.style.overflow = 'hidden';
//   }

//   closeModal(modalType: string) {
//     switch(modalType) {
//       case 'add':
//         this.isAddModalOpen = false;
//         break;
//       case 'view':
//         this.isViewModalOpen = false;
//         this.viewAsset = null;
//         break;
//       case 'edit':
//         this.isEditModalOpen = false;
//         this.editAsset = null;
//         this.editingAssetId = null;
//         break;
//       case 'bulk':
//         this.isBulkUploadModalOpen = false;
//         break;
//       case 'delete':
//         this.isDeleteModalOpen = false;
//         break;
//       case 'export':
//         this.isExportModalOpen = false;
//         break;
//     }
//     document.body.style.overflow = '';
//   }

//   closeAllModals() {
//     this.isAddModalOpen = false;
//     this.isViewModalOpen = false;
//     this.isEditModalOpen = false;
//     this.isBulkUploadModalOpen = false;
//     this.isDeleteModalOpen = false;
//     this.isExportModalOpen = false;
//     this.viewAsset = null;
//     this.editAsset = null;
//     this.editingAssetId = null;
//     document.body.style.overflow = '';
//   }

//   @HostListener('document:keydown.escape')
//   onEscapePress() {
//     this.closeAllModals();
//   }

//   // =====================================================
//   // REFRESH ASSETS
//   // =====================================================

//   refreshAssets() {
//     this.loadAllAssets();
//   }

//   // =====================================================
//   // ADD ASSET
//   // =====================================================

//   resetAssetForm() {
//     this.newAsset = this.getEmptyAsset();
//     this.selectedCategory = 'Component';
//     this.selectedFile = null;
//   }

//   openAddModal() {
//     this.resetAssetForm();
//     this.openModal('add');
//   }

//   selectCategory(category: string) {
//     this.selectedCategory = category;
//     this.newAsset.category = category;
//   }

//   isCategorySelected(category: string): boolean {
//     return this.selectedCategory === category;
//   }

//   showComponentToolFields(): boolean {
//     return this.selectedCategory !== 'Equipment';
//   }

//   showEquipmentFields(): boolean {
//     return this.selectedCategory === 'Equipment';
//   }

//   onFileSelected(event: Event) {
//     const input = event.target as HTMLInputElement;
//     if (input.files && input.files.length > 0) {
//       this.selectedFile = input.files[0];
//       this.showToast(`Selected file: ${this.selectedFile.name}`, 'info');
//     }
//   }

//   saveAsset() {
//     const asset = this.newAsset;
//     const assetName = asset.assetName.trim();
//     const total = asset.total;

//     if (assetName === '') {
//       this.showToast('Asset Name is required.', 'error');
//       return;
//     }
//     if (isNaN(total) || total <= 0) {
//       this.showToast('Please enter Total Count.', 'error');
//       return;
//     }

//     this.isSubmitting = true;

//     // Prepare the inventory object for backend
//     const inventoryData = this.mapAssetToInventory({
//       ...asset,
//       // Set available based on category
//       available: this.selectedCategory === 'Equipment' ? total : (asset.available || total)
//     });

//     // Determine status
//     if (this.selectedCategory === 'Equipment') {
//       if (asset.remarks && (asset.remarks.toLowerCase().includes('maintenance') || 
//           asset.remarks.toLowerCase().includes('repair'))) {
//         inventoryData.status = 'Maintenance';
//       } else {
//         inventoryData.status = 'Available';
//       }
//     } else {
//       const available = inventoryData.availableQuantity || 0;
//       const minStock = inventoryData.minimumStock || 0;
//       if (available === 0) {
//         inventoryData.status = 'Out of Stock';
//       } else if (available <= minStock) {
//         inventoryData.status = 'Low Stock';
//       } else {
//         inventoryData.status = 'Available';
//       }
//     }

//     this.inventoryService.saveInventory(inventoryData)
//       .pipe(finalize(() => this.isSubmitting = false))
//       .subscribe({
//         next: (savedItem: Inventory) => {
//           // Map the saved item back to Asset
//           const newAsset = this.mapInventoryToAsset(savedItem);
//           this.inventory.push(newAsset);
//           this.filteredInventory = [...this.inventory];
//           this.currentPage = Math.ceil(this.filteredInventory.length / this.rowsPerPage);
//           this.closeModal('add');
//           this.showToast(`"${assetName}" added successfully!`);

//           // If there's an image, upload it
//           if (this.selectedFile && savedItem.itemId) {
//             this.uploadImage(savedItem.itemId, this.selectedFile);
//           }
//         },
//         error: (error) => {
//           console.error('Error saving inventory:', error);
//           this.showToast(`Failed to add "${assetName}": ${error.error || 'Please try again.'}`, 'error');
//         }
//       });
//   }

//   // =====================================================
//   // IMAGE UPLOAD
//   // =====================================================

//   uploadImage(itemId: number, file: File) {
//     this.inventoryService.uploadImage(itemId, file).subscribe({
//       next: (response) => {
//         this.showToast('Image uploaded successfully!', 'success');
//         this.loadAllAssets(); // Refresh to get the updated image
//       },
//       error: (error) => {
//         console.error('Error uploading image:', error);
//         this.showToast('Failed to upload image.', 'error');
//       }
//     });
//   }

//   // =====================================================
//   // VIEW ASSET
//   // =====================================================

//   viewAssetDetails(asset: Asset) {
//     this.viewAsset = { ...asset };
//     this.openModal('view');
//   }

//   isEquipmentView(): boolean {
//     return this.viewAsset?.category === 'Equipment';
//   }

//   isComponentToolView(): boolean {
//     return this.viewAsset?.category !== 'Equipment';
//   }

//   // =====================================================
//   // EDIT ASSET (Only for Inventory items, not Equipment)
//   // =====================================================

//   openEditModal(asset: Asset) {
//     if (asset.sourceType === 'equipment') {
//       this.showToast('Equipment can only be edited from the Equipment module.', 'warning');
//       return;
//     }
//     this.editingAssetId = asset.id;
//     this.editAsset = { ...asset };
//     this.selectedFile = null;
//     this.openModal('edit');
//   }

//   isEquipmentEdit(): boolean {
//     return this.editAsset?.category === 'Equipment';
//   }

//   isComponentToolEdit(): boolean {
//     return this.editAsset?.category !== 'Equipment';
//   }

//   onEditFileSelected(event: Event) {
//     const input = event.target as HTMLInputElement;
//     if (input.files && input.files.length > 0) {
//       this.selectedFile = input.files[0];
//       this.showToast(`Selected file: ${this.selectedFile.name}`, 'info');
//     }
//   }

//   saveChanges() {
//     if (!this.editAsset) return;
    
//     this.isSubmitting = true;

//     // Prepare the inventory object for backend
//     const inventoryData = this.mapAssetToInventory(this.editAsset);

//     // Recalculate status
//     if (this.editAsset.category === 'Equipment') {
//       if (this.editAsset.remarks && (this.editAsset.remarks.toLowerCase().includes('maintenance') || 
//           this.editAsset.remarks.toLowerCase().includes('repair'))) {
//         inventoryData.status = 'Maintenance';
//       } else {
//         inventoryData.status = 'Available';
//       }
//       // For equipment, available = total
//       inventoryData.availableQuantity = inventoryData.totalQuantity;
//     } else {
//       const available = inventoryData.availableQuantity || 0;
//       const minStock = inventoryData.minimumStock || 0;
//       if (available === 0) {
//         inventoryData.status = 'Out of Stock';
//       } else if (available <= minStock) {
//         inventoryData.status = 'Low Stock';
//       } else {
//         inventoryData.status = 'Available';
//       }
//     }

//     this.inventoryService.updateInventory(inventoryData)
//       .pipe(finalize(() => this.isSubmitting = false))
//       .subscribe({
//         next: (updatedItem: Inventory) => {
//           const updatedAsset = this.mapInventoryToAsset(updatedItem);
//           const index = this.inventory.findIndex(item => item.id === updatedAsset.id);
//           if (index !== -1) {
//             this.inventory[index] = updatedAsset;
//           }
//           this.filteredInventory = [...this.inventory];
//           this.closeModal('edit');
//           this.showToast(`"${updatedAsset.assetName}" updated successfully!`);

//           // If there's a new image, upload it
//           if (this.selectedFile && updatedItem.itemId) {
//             this.uploadImage(updatedItem.itemId, this.selectedFile);
//           }
//         },
//         error: (error) => {
//           console.error('Error updating inventory:', error);
//           this.showToast(`Failed to update: ${error.error || 'Please try again.'}`, 'error');
//         }
//       });
//   }

//   // =====================================================
//   // DELETE ASSET (Only for Inventory items)
//   // =====================================================

//   confirmDelete() {
//     const asset = this.inventory.find(item => item.id === this.editingAssetId);
//     if (asset) {
//       if (asset.sourceType === 'equipment') {
//         this.showToast('Equipment can only be deleted from the Equipment module.', 'warning');
//         this.closeModal('edit');
//         return;
//       }
//       this.deleteAssetName = asset.assetName;
//       this.closeModal('edit');
//       this.openModal('delete');
//     } else {
//       this.showToast('No asset selected to delete.', 'error');
//     }
//   }

//   deleteAsset() {
//     if (!this.editingAssetId) {
//       this.showToast('No asset selected to delete.', 'error');
//       return;
//     }

//     this.isDeleting = true;
//     const assetName = this.deleteAssetName;

//     this.inventoryService.deleteInventory(this.editingAssetId)
//       .pipe(finalize(() => this.isDeleting = false))
//       .subscribe({
//         next: () => {
//           const index = this.inventory.findIndex(item => item.id === this.editingAssetId);
//           if (index !== -1) {
//             this.inventory.splice(index, 1);
//           }
//           this.filteredInventory = [...this.inventory];
//           const totalPages = this.getTotalPages();
//           if (this.currentPage > totalPages) this.currentPage = totalPages || 1;
//           this.closeModal('delete');
//           this.editingAssetId = null;
//           this.showToast(`"${assetName}" has been deleted.`);
//         },
//         error: (error) => {
//           console.error('Error deleting inventory:', error);
//           this.showToast(`Failed to delete "${assetName}": ${error.error || 'Please try again.'}`, 'error');
//         }
//       });
//   }

//   // =====================================================
//   // BULK UPLOAD
//   // =====================================================

//   onBulkFileSelected(event: Event) {
//     const input = event.target as HTMLInputElement;
//     if (input.files && input.files.length > 0) {
//       this.bulkUploadFile = input.files[0];
//     }
//   }

//   downloadTemplate() {
//     this.showToast('Template download will be available soon.', 'info');
//   }

//   importAssets(event: Event) {
//     const input = event.target as HTMLInputElement;
//     if (!input.files || input.files.length === 0) {
//       this.showToast('Please choose an Excel file.', 'warning');
//       return;
//     }

//     const file = input.files[0];
//     this.isSubmitting = true;

//     this.inventoryService.bulkUpload(file)
//       .pipe(finalize(() => {
//         this.isSubmitting = false;
//         input.value = '';
//       }))
//       .subscribe({
//         next: (response: BulkUploadResponse) => {
//           const message = `Upload complete! ${response.successCount} succeeded, ${response.failureCount} failed.`;
//           this.showToast(message, response.failureCount > 0 ? 'warning' : 'success');
          
//           if (response.errors && response.errors.length > 0) {
//             console.warn('Bulk upload errors:', response.errors);
//             // Show first few errors in a separate toast or log
//             const errorSummary = response.errors.slice(0, 3).join('; ');
//             if (response.errors.length > 3) {
//               this.showToast(`Errors: ${errorSummary} ... (${response.errors.length - 3} more)`, 'error');
//             } else {
//               this.showToast(`Errors: ${errorSummary}`, 'error');
//             }
//           }
          
//           this.closeModal('bulk');
//           this.loadAllAssets(); // Refresh the list
//         },
//         error: (error) => {
//           console.error('Error uploading bulk file:', error);
//           this.showToast('Bulk upload failed: ' + (error.error || 'Please try again.'), 'error');
//         }
//       });
//   }

//   // Add this method to clear bulk file input
//   clearBulkFileInput() {
//     const input = document.getElementById('excelFile') as HTMLInputElement;
//     if (input) {
//       input.value = '';
//     }
//   }

//   // =====================================================
//   // EXPORT
//   // =====================================================

//   openExportModal() {
//     this.selectedExport = 'all';
//     this.openModal('export');
//   }

//   selectExport(type: string) {
//     this.selectedExport = type;
//   }

//   isExportSelected(type: string): boolean {
//     return this.selectedExport === type;
//   }

//   getExportCount(type: string): number {
//     switch(type) {
//       case 'all': return this.inventory.length;
//       case 'Component': return this.inventory.filter(i => i.category === 'Component').length;
//       case 'Tool': return this.inventory.filter(i => i.category === 'Tool').length;
//       case 'Equipment': return this.inventory.filter(i => i.category === 'Equipment').length;
//       default: return 0;
//     }
//   }

//   confirmExport() {
//     let dataToExport: Asset[] = [];
//     let fileName = '';

//     if (this.selectedExport === 'all') {
//       dataToExport = [...this.inventory];
//       fileName = 'All_Assets';
//     } else {
//       dataToExport = this.inventory.filter(i => i.category === this.selectedExport);
//       fileName = this.selectedExport + 's';
//     }

//     if (dataToExport.length === 0) {
//       this.showToast('No assets found to export.', 'warning');
//       return;
//     }

//     this.exportToCSV(dataToExport, fileName);
//     this.closeModal('export');
//     this.showToast(`Exported ${dataToExport.length} assets successfully!`);
//   }

//   exportToCSV(data: Asset[], fileName: string) {
//     const headers = [
//       'Sl No.',
//       'Asset Name',
//       'Category',
//       'Make',
//       'Specification',
//       'Cost (₹)',
//       'Total Count',
//       'Available',
//       'Issued',
//       'Status',
//       'Lab',
//       'Cupboard',
//       'Shelf 1',
//       'Count 1',
//       'Shelf 2',
//       'Count 2',
//       'Return Timeline',
//       'Purpose',
//       'Comments',
//       'Remarks',
//       'Item Code',
//       'Unit',
//       'Created At',
//       'Updated At'
//     ];

//     const rows = data.map(asset => [
//       asset.id,
//       asset.assetName,
//       asset.category,
//       asset.make,
//       asset.specification,
//       asset.cost || '',
//       asset.total,
//       asset.category === 'Equipment' ? '-' : asset.available,
//       asset.category === 'Equipment' ? '-' : asset.issued,
//       asset.status,
//       asset.lab,
//       asset.cupboard || '',
//       asset.shelf1 || '',
//       asset.count1 || '',
//       asset.shelf2 || '',
//       asset.count2 || '',
//       asset.returnTimeline || '',
//       asset.purpose || '',
//       asset.comments || '',
//       asset.remarks || '',
//       asset.itemCode || '',
//       asset.unit || 'nos',
//       asset.createdAt || '',
//       asset.updatedAt || ''
//     ]);

//     const csvContent = [
//       headers.join(','),
//       ...rows.map(row => row.map(cell => 
//         typeof cell === 'string' && (cell.includes(',') || cell.includes('"')) 
//           ? `"${cell.replace(/"/g, '""')}"` 
//           : cell
//       ).join(','))
//     ].join('\n');

//     const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
//     const link = document.createElement('a');
//     const url = URL.createObjectURL(blob);
//     link.setAttribute('href', url);
//     link.setAttribute('download', `${fileName}_${new Date().toISOString().split('T')[0]}.csv`);
//     document.body.appendChild(link);
//     link.click();
//     document.body.removeChild(link);
//     URL.revokeObjectURL(url);
//   }

//   // =====================================================
//   // TOAST NOTIFICATION
//   // =====================================================

//   showToast(message: string, type: string = 'success') {
//     // Remove existing toast
//     const existingToast = document.querySelector('.toast-notification');
//     if (existingToast) {
//       existingToast.remove();
//     }

//     const toast = document.createElement('div');
//     toast.className = `toast-notification ${type}`;
    
//     const icon = document.createElement('i');
//     const iconMap: Record<string, string> = {
//       success: 'fa-solid fa-check-circle',
//       error: 'fa-solid fa-circle-exclamation',
//       warning: 'fa-solid fa-triangle-exclamation',
//       info: 'fa-solid fa-circle-info'
//     };
//     icon.className = iconMap[type] || iconMap['success'];
//     toast.prepend(icon);
    
//     const textSpan = document.createElement('span');
//     textSpan.textContent = message;
//     toast.appendChild(textSpan);
    
//     document.body.appendChild(toast);
    
//     requestAnimationFrame(() => {
//       toast.classList.add('show');
//     });
    
//     setTimeout(() => {
//       toast.classList.remove('show');
//       setTimeout(() => {
//         if (toast.parentNode) {
//           toast.remove();
//         }
//       }, 300);
//     }, 3000);
//   }

//   // =====================================================
//   // SIDEBAR TOGGLE
//   // =====================================================

//   toggleSidebar() {
//     this.isSidebarOpen = !this.isSidebarOpen;
//   }

//   @HostListener('window:resize')
//   onResize() {
//     if (window.innerWidth > 992 && this.isSidebarOpen) {
//       this.isSidebarOpen = false;
//     }
//   }

//   // =====================================================
//   // FLIP CARDS
//   // =====================================================

//   flipCard(event: Event) {
//     const card = (event.currentTarget as HTMLElement).closest('.flip-card');
//     if (card) {
//       card.classList.toggle('flipped');
//     }
//   }
// }
import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { finalize, catchError } from 'rxjs/operators';
import { forkJoin, of } from 'rxjs';

import { InventoryService } from '../../../core/services/inventory.service';
import { Inventory, BulkUploadResponse } from '../../../core/models/inventory';

import { EquipmentService } from '../../../core/services/equipment.service';
import {
  EquipmentResponseDto,
  EquipmentMasterResponseDto
} from '../../../core/models/equipment';
import * as XLSX from 'xlsx';

export interface Asset {
  id: number;
  assetName: string;
  category: string;
  assetType?: string;
  make: string;
  specification: string;
  cost: number | string;
  returnTimeline: string;
  total: number;
  available: number;
  issued: number;
  componentType: string;
  lab: string;
  cupboard: string;
  shelf1: string;
  count1: number | string;
  shelf2: string;
  count2: number | string;
  purpose: string;
  comments: string;
  remarks: string;
  status: string;
  minQty?: number;
  itemCode?: string;
  unit?: string;
  itemImage?: string | Blob;
  createdAt?: string;
  updatedAt?: string;

  assetCode?: string;
  serialNumber?: string;
  bookingStatus?: string;
  maintenanceStatus?: string;
  location?: string;
  purchaseDate?: string;
  equipmentMasterId?: number;
  sourceType?: 'inventory' | 'equipment';
}

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './inventory.component.html',
  styleUrls: ['./inventory.component.css']
})
export class InventoryComponent implements OnInit, OnDestroy {

  inventory: Asset[] = [];
  filteredInventory: Asset[] = [];

  currentPage = 1;
  rowsPerPage = 10;
  selectedCategory = 'Component';
  activeQuickFilter = 'All';
  currentSearchTerm = '';
  editingAssetId: number | null = null;
  selectedExport = 'all';

  isLoading = false;
  isSubmitting = false;
  isDeleting = false;

  isAddModalOpen = false;
  isViewModalOpen = false;
  isEditModalOpen = false;
  isBulkUploadModalOpen = false;
  isDeleteModalOpen = false;
  isExportModalOpen = false;

  isSidebarOpen = false;

  searchText = '';
  categoryFilter = '';
  statusFilter = '';

  viewAsset: Asset | null = null;
  editAsset: Asset | null = null;
  deleteAssetName = '';

  newAsset: Asset = this.getEmptyAsset();

  selectedFile: File | null = null;
  bulkUploadFile: File | null = null;

  rawInventoryData: Inventory[] = [];
  rawEquipmentData: EquipmentResponseDto[] = [];
  rawEquipmentMasterData: EquipmentMasterResponseDto[] = [];

  constructor(
    private inventoryService: InventoryService,
    private equipmentService: EquipmentService
  ) {}

  ngOnInit(): void {
    this.loadAllAssets();
  }

  ngOnDestroy(): void {}

  loadAllAssets(): void {
    this.isLoading = true;

    forkJoin({
      inventory: this.inventoryService.getAllInventory().pipe(
        catchError(error => {
          console.error('Inventory API failed:', error);
          return of([]);
        })
      ),
      equipment: this.equipmentService.getEquipments().pipe(
        catchError(error => {
          console.error('Equipment API failed:', error);
          return of([]);
        })
      ),
      equipmentMasters: this.equipmentService.getEquipmentMasters().pipe(
        catchError(error => {
          console.error('Equipment master API failed:', error);
          return of([]);
        })
      )
    })
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: (result) => {
          this.rawInventoryData = result.inventory;
          this.rawEquipmentData = result.equipment;
          this.rawEquipmentMasterData = result.equipmentMasters;

          const inventoryAssets = result.inventory.map(item =>
            this.mapInventoryToAsset(item)
          );

          const equipmentAssets = result.equipment.map(item =>
            this.mapEquipmentToAsset(item, result.equipmentMasters)
          );

          this.inventory = [...inventoryAssets, ...equipmentAssets];
          this.filteredInventory = [...this.inventory];

          this.updateStats();

          this.showToast(
            `Loaded ${inventoryAssets.length} inventory items and ${equipmentAssets.length} equipment items`,
            'success'
          );
        },
        error: (error) => {
          console.error('Error loading assets:', error);
          this.showToast('Failed to load assets. Please try again.', 'error');
          this.inventory = [];
          this.filteredInventory = [];
        }
      });
  }

  mapInventoryToAsset(item: Inventory): Asset {
    const total = item.totalQuantity || 0;
    const available = item.availableQuantity || 0;
    const issued = total - available;

    const remarks = (item as any).remarks || item.comments || '';

    let status = item.status || 'Available';

    if (available === 0) {
      status = 'Out of Stock';
    } else if (item.minimumStock && available <= item.minimumStock) {
      status = 'Low Stock';
    } else {
      status = 'Available';
    }

    return {
      id: item.itemId || 0,
      assetName: item.itemName || '',
      category: item.itemCategory || 'Component',
      make: item.make || '',
      specification: item.specification || '',
      cost: item.cost || '',
      returnTimeline: item.returnTimeline || 'Daily',
      total,
      available,
      issued,
      componentType: item.itemCategory || 'Component',
      lab: item.lab || '',
      cupboard: item.cupboard || '',
      shelf1: item.shelf1 || '',
      count1: item.shelf1Count || '',
      shelf2: item.shelf2 || '',
      count2: item.shelf2Count || '',
      purpose: item.purpose || '',
      comments: item.comments || '',
      remarks,
      status,
      minQty: item.minimumStock || 0,
      itemCode: item.itemCode,
      unit: item.unit,
      itemImage: item.itemImage,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      sourceType: 'inventory'
    };
  }

  mapEquipmentToAsset(
    equipment: EquipmentResponseDto,
    masters: EquipmentMasterResponseDto[]
  ): Asset {
    const master = masters.find(
      m => m.equipmentMasterId === equipment.equipmentMasterId
    );

    let status = 'Available';

    if (equipment.maintenanceStatus?.toLowerCase() === 'maintenance') {
      status = 'Maintenance';
    } else if (equipment.bookingStatus?.toLowerCase() === 'booked') {
      status = 'Issued';
    } else if (equipment.bookingStatus?.toLowerCase() === 'available') {
      status = 'Available';
    }

    return {
      id: equipment.equipmentId,
      assetName: equipment.equipmentName || master?.equipmentName || 'Unknown Equipment',
      category: 'Equipment',
      make: master?.make || '',
      specification: master?.specification || equipment.serialNumber || '',
      cost: master?.cost || '',
      returnTimeline: 'Project Completion',
      total: 1,
      available: equipment.bookingStatus?.toLowerCase() === 'available' ? 1 : 0,
      issued: equipment.bookingStatus?.toLowerCase() === 'booked' ? 1 : 0,
      componentType: 'Equipment',
      lab: master?.lab || equipment.location || '',
      cupboard: '',
      shelf1: '',
      count1: '',
      shelf2: '',
      count2: '',
      purpose: '',
      comments: '',
      remarks: equipment.remarks || master?.remarks || '',
      status,
      minQty: 0,
      itemCode: equipment.assetCode || equipment.serialNumber || `EQ-${equipment.equipmentId}`,
      unit: 'unit',
      itemImage: master?.equipmentImage,
      createdAt: equipment.createdAt,
      updatedAt: equipment.createdAt,
      assetCode: equipment.assetCode,
      serialNumber: equipment.serialNumber,
      bookingStatus: equipment.bookingStatus,
      maintenanceStatus: equipment.maintenanceStatus,
      location: equipment.location,
      purchaseDate: equipment.purchaseDate,
      equipmentMasterId: equipment.equipmentMasterId,
      sourceType: 'equipment'
    };
  }

  mapAssetToInventory(asset: Asset): Inventory {
    const inventoryData: Inventory = {
      itemCode: asset.itemCode || `ITEM-${Date.now()}`,
      itemName: asset.assetName,
      itemCategory: asset.category,
      make: asset.make || '',
      specification: asset.specification || '',
      cost: typeof asset.cost === 'string'
        ? parseFloat(asset.cost) || 0
        : asset.cost || 0,
      returnTimeline: asset.returnTimeline || '',
      totalQuantity: asset.total,
      availableQuantity: asset.available,
      minimumStock: asset.minQty || 0,
      unit: asset.unit || 'nos',
      lab: asset.lab || '',
      cupboard: asset.cupboard || '',
      shelf1: asset.shelf1 || '',
      shelf1Count: typeof asset.count1 === 'string'
        ? parseInt(asset.count1, 10) || 0
        : asset.count1 || 0,
      shelf2: asset.shelf2 || '',
      shelf2Count: typeof asset.count2 === 'string'
        ? parseInt(asset.count2, 10) || 0
        : asset.count2 || 0,
      purpose: asset.purpose || '',
      comments: asset.comments || '',
      itemImage: asset.itemImage,
      status: asset.status,
      createdAt: asset.createdAt || '',
      updatedAt: asset.updatedAt || ''
    };

    if (asset.id && asset.id > 0) {
      inventoryData.itemId = asset.id;
    }

    return inventoryData;
  }

  getEmptyAsset(): Asset {
    return {
      id: 0,
      assetName: '',
      category: 'Component',
      make: '',
      specification: '',
      cost: '',
      returnTimeline: 'Daily',
      total: 0,
      available: 0,
      issued: 0,
      componentType: '',
      lab: 'IoT Lab',
      cupboard: '',
      shelf1: '',
      count1: '',
      shelf2: '',
      count2: '',
      purpose: '',
      comments: '',
      remarks: '',
      status: 'Available',
      minQty: 0,
      itemCode: '',
      unit: 'nos',
      sourceType: 'inventory'
    };
  }

  highlightText(text: string, searchTerm: string): string {
    if (!text) {
      return '';
    }

    if (!searchTerm || searchTerm.trim() === '') {
      return text;
    }

    const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');

    return text.replace(regex, '<span class="search-highlight">$1</span>');
  }

  updateStats(): void {}

  getTotalInventory(): number {
    return this.inventory.reduce((sum, item) => sum + item.total, 0);
  }

  getAvailableInventory(): number {
    return this.inventory.reduce((sum, item) => sum + item.available, 0);
  }

  getIssuedInventory(): number {
    return this.inventory.reduce((sum, item) => sum + item.issued, 0);
  }

  getLowStockCount(): number {
    return this.inventory.filter(
      item => item.status === 'Low Stock' && item.category !== 'Equipment'
    ).length;
  }

  getComponentTotal(): number {
    return this.inventory
      .filter(i => i.category === 'Component')
      .reduce((s, i) => s + i.total, 0);
  }

  getToolTotal(): number {
    return this.inventory
      .filter(i => i.category === 'Tool')
      .reduce((s, i) => s + i.total, 0);
  }

  getEquipmentTotal(): number {
    return this.inventory.filter(i => i.category === 'Equipment').length;
  }

  getAvailableComponents(): number {
    return this.inventory
      .filter(i => i.category === 'Component')
      .reduce((s, i) => s + i.available, 0);
  }

  getAvailableTools(): number {
    return this.inventory
      .filter(i => i.category === 'Tool')
      .reduce((s, i) => s + i.available, 0);
  }

  getAvailableEquipments(): number {
    return this.inventory
      .filter(i => i.category === 'Equipment' && i.available === 1).length;
  }

  getIssuedComponents(): number {
    return this.inventory
      .filter(i => i.category === 'Component')
      .reduce((s, i) => s + i.issued, 0);
  }

  getIssuedTools(): number {
    return this.inventory
      .filter(i => i.category === 'Tool')
      .reduce((s, i) => s + i.issued, 0);
  }

  getIssuedEquipments(): number {
    return this.inventory
      .filter(i => i.category === 'Equipment' && i.status === 'Issued').length;
  }

  getLowComponents(): number {
    return this.inventory
      .filter(i => i.category === 'Component' && i.status === 'Low Stock').length;
  }

  getLowTools(): number {
    return this.inventory
      .filter(i => i.category === 'Tool' && i.status === 'Low Stock').length;
  }

  applyFilters(): void {
    const searchText = this.searchText.toLowerCase().trim();
    const category = this.categoryFilter;
    const status = this.statusFilter;

    this.filteredInventory = this.inventory.filter(asset => {
      const matchesSearch =
        asset.assetName.toLowerCase().includes(searchText) ||
        asset.make.toLowerCase().includes(searchText) ||
        asset.specification.toLowerCase().includes(searchText) ||
        !!asset.itemCode?.toLowerCase().includes(searchText) ||
        !!asset.assetCode?.toLowerCase().includes(searchText) ||
        !!asset.serialNumber?.toLowerCase().includes(searchText);

      const matchesCategory = category === '' || asset.category === category;
      const matchesStatus = status === '' || asset.status === status;

      let matchesQuick = true;

      switch (this.activeQuickFilter) {
        case 'Components':
          matchesQuick = asset.category === 'Component';
          break;
        case 'Tools':
          matchesQuick = asset.category === 'Tool';
          break;
        case 'Equipments':
          matchesQuick = asset.category === 'Equipment';
          break;
        case 'Low Stock':
          matchesQuick = asset.status === 'Low Stock';
          break;
        case 'Out of Stock':
          matchesQuick = asset.status === 'Out of Stock';
          break;
        case 'Maintenance':
          matchesQuick = asset.status === 'Maintenance';
          break;
        default:
          matchesQuick = true;
      }

      return matchesSearch && matchesCategory && matchesStatus && matchesQuick;
    });

    this.currentSearchTerm = searchText;
    this.currentPage = 1;
  }

  onSearch(): void {
    this.applyFilters();
  }

  onCategoryFilterChange(): void {
    this.applyFilters();
  }

  onStatusFilterChange(): void {
    this.applyFilters();
  }

  setQuickFilter(filter: string): void {
    this.activeQuickFilter = filter;
    this.applyFilters();
  }

  resetFilters(): void {
    this.searchText = '';
    this.currentSearchTerm = '';
    this.categoryFilter = '';
    this.statusFilter = '';
    this.activeQuickFilter = 'All';
    this.filteredInventory = [...this.inventory];
    this.currentPage = 1;
  }

  getPaginatedData(): Asset[] {
    const start = (this.currentPage - 1) * this.rowsPerPage;
    const end = Math.min(start + this.rowsPerPage, this.filteredInventory.length);
    return this.filteredInventory.slice(start, end);
  }

  getTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredInventory.length / this.rowsPerPage));
  }

  getStartIndex(): number {
    return this.filteredInventory.length === 0
      ? 0
      : (this.currentPage - 1) * this.rowsPerPage + 1;
  }

  getEndIndex(): number {
    return Math.min(this.currentPage * this.rowsPerPage, this.filteredInventory.length);
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  nextPage(): void {
    if (this.currentPage < this.getTotalPages()) {
      this.currentPage++;
    }
  }

  openModal(modalType: string): void {
    switch (modalType) {
      case 'add':
        this.isAddModalOpen = true;
        break;
      case 'view':
        this.isViewModalOpen = true;
        break;
      case 'edit':
        this.isEditModalOpen = true;
        break;
      case 'bulk':
        this.isBulkUploadModalOpen = true;
        break;
      case 'delete':
        this.isDeleteModalOpen = true;
        break;
      case 'export':
        this.isExportModalOpen = true;
        break;
    }

    document.body.style.overflow = 'hidden';
  }

  closeModal(modalType: string): void {
    switch (modalType) {
      case 'add':
        this.isAddModalOpen = false;
        break;
      case 'view':
        this.isViewModalOpen = false;
        this.viewAsset = null;
        break;
      case 'edit':
        this.isEditModalOpen = false;
        this.editAsset = null;
        this.editingAssetId = null;
        break;
      case 'bulk':
        this.isBulkUploadModalOpen = false;
        break;
      case 'delete':
        this.isDeleteModalOpen = false;
        break;
      case 'export':
        this.isExportModalOpen = false;
        break;
    }

    document.body.style.overflow = '';
  }

  closeAllModals(): void {
    this.isAddModalOpen = false;
    this.isViewModalOpen = false;
    this.isEditModalOpen = false;
    this.isBulkUploadModalOpen = false;
    this.isDeleteModalOpen = false;
    this.isExportModalOpen = false;

    this.viewAsset = null;
    this.editAsset = null;
    this.editingAssetId = null;

    document.body.style.overflow = '';
  }

  @HostListener('document:keydown.escape')
  onEscapePress(): void {
    this.closeAllModals();
  }

  refreshAssets(): void {
    this.loadAllAssets();
  }

  resetAssetForm(): void {
    this.newAsset = this.getEmptyAsset();
    this.selectedCategory = 'Component';
    this.selectedFile = null;
  }

  openAddModal(): void {
    this.resetAssetForm();
    this.openModal('add');
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.newAsset.category = category;
  }

  isCategorySelected(category: string): boolean {
    return this.selectedCategory === category;
  }

  showComponentToolFields(): boolean {
    return this.selectedCategory !== 'Equipment';
  }

  showEquipmentFields(): boolean {
    return this.selectedCategory === 'Equipment';
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
      this.showToast(`Selected file: ${this.selectedFile.name}`, 'info');
    }
  }

  saveAsset(): void {
    const asset = this.newAsset;
    const assetName = asset.assetName.trim();
    const total = Number(asset.total);

    if (assetName === '') {
      this.showToast('Asset Name is required.', 'error');
      return;
    }

    if (isNaN(total) || total <= 0) {
      this.showToast('Please enter Total Count.', 'error');
      return;
    }

    this.isSubmitting = true;

    const inventoryData = this.mapAssetToInventory({
      ...asset,
      total,
      available: this.selectedCategory === 'Equipment'
        ? total
        : Number(asset.available || total)
    });

    const available = inventoryData.availableQuantity || 0;
    const minStock = inventoryData.minimumStock || 0;

    if (available === 0) {
      inventoryData.status = 'Out of Stock';
    } else if (available <= minStock) {
      inventoryData.status = 'Low Stock';
    } else {
      inventoryData.status = 'Available';
    }

    this.inventoryService.saveInventory(inventoryData)
      .pipe(finalize(() => this.isSubmitting = false))
      .subscribe({
        next: (savedItem: Inventory) => {
          const savedAsset = this.mapInventoryToAsset(savedItem);

          this.inventory.push(savedAsset);
          this.filteredInventory = [...this.inventory];

          this.currentPage = Math.ceil(this.filteredInventory.length / this.rowsPerPage);

          this.closeModal('add');
          this.showToast(`"${assetName}" added successfully!`, 'success');

          if (this.selectedFile && savedItem.itemId) {
            this.uploadImage(savedItem.itemId, this.selectedFile);
          }
        },
        error: (error) => {
          console.error('Error saving inventory:', error);
          this.showToast(`Failed to add "${assetName}".`, 'error');
        }
      });
  }

  uploadImage(itemId: number, file: File): void {
    this.inventoryService.uploadImage(itemId, file).subscribe({
      next: () => {
        this.showToast('Image uploaded successfully!', 'success');
        this.loadAllAssets();
      },
      error: (error) => {
        console.error('Error uploading image:', error);
        this.showToast('Failed to upload image.', 'error');
      }
    });
  }

  viewAssetDetails(asset: Asset): void {
    this.viewAsset = { ...asset };
    this.openModal('view');
  }

  isEquipmentView(): boolean {
    return this.viewAsset?.category === 'Equipment';
  }

  isComponentToolView(): boolean {
    return this.viewAsset?.category !== 'Equipment';
  }

  openEditModal(asset: Asset): void {
    if (asset.sourceType === 'equipment') {
      this.showToast('Equipment can only be edited from the Equipment module.', 'warning');
      return;
    }

    this.editingAssetId = asset.id;
    this.editAsset = { ...asset };
    this.selectedFile = null;
    this.openModal('edit');
  }

  isEquipmentEdit(): boolean {
    return this.editAsset?.category === 'Equipment';
  }

  isComponentToolEdit(): boolean {
    return this.editAsset?.category !== 'Equipment';
  }

  onEditFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
      this.showToast(`Selected file: ${this.selectedFile.name}`, 'info');
    }
  }

  saveChanges(): void {
    if (!this.editAsset) {
      return;
    }

    this.isSubmitting = true;

    const inventoryData = this.mapAssetToInventory(this.editAsset);

    const available = inventoryData.availableQuantity || 0;
    const minStock = inventoryData.minimumStock || 0;

    if (available === 0) {
      inventoryData.status = 'Out of Stock';
    } else if (available <= minStock) {
      inventoryData.status = 'Low Stock';
    } else {
      inventoryData.status = 'Available';
    }

    this.inventoryService.updateInventory(inventoryData)
      .pipe(finalize(() => this.isSubmitting = false))
      .subscribe({
        next: (updatedItem: Inventory) => {
          const updatedAsset = this.mapInventoryToAsset(updatedItem);

          const index = this.inventory.findIndex(item => item.id === updatedAsset.id);

          if (index !== -1) {
            this.inventory[index] = updatedAsset;
          }

          this.filteredInventory = [...this.inventory];

          this.closeModal('edit');
          this.showToast(`"${updatedAsset.assetName}" updated successfully!`, 'success');

          if (this.selectedFile && updatedItem.itemId) {
            this.uploadImage(updatedItem.itemId, this.selectedFile);
          }
        },
        error: (error) => {
          console.error('Error updating inventory:', error);
          this.showToast('Failed to update asset.', 'error');
        }
      });
  }

  confirmDelete(): void {
    const asset = this.inventory.find(item => item.id === this.editingAssetId);

    if (!asset) {
      this.showToast('No asset selected to delete.', 'error');
      return;
    }

    if (asset.sourceType === 'equipment') {
      this.showToast('Equipment can only be deleted from the Equipment module.', 'warning');
      this.closeModal('edit');
      return;
    }

    this.deleteAssetName = asset.assetName;
    this.closeModal('edit');
    this.openModal('delete');
  }

  deleteAsset(): void {
    if (!this.editingAssetId) {
      this.showToast('No asset selected to delete.', 'error');
      return;
    }

    this.isDeleting = true;
    const assetName = this.deleteAssetName;

    this.inventoryService.deleteInventory(this.editingAssetId)
      .pipe(finalize(() => this.isDeleting = false))
      .subscribe({
        next: () => {
          this.inventory = this.inventory.filter(
            item => item.id !== this.editingAssetId
          );

          this.filteredInventory = [...this.inventory];

          if (this.currentPage > this.getTotalPages()) {
            this.currentPage = this.getTotalPages();
          }

          this.closeModal('delete');
          this.editingAssetId = null;

          this.showToast(`"${assetName}" has been deleted.`, 'success');
        },
        error: (error) => {
          console.error('Error deleting inventory:', error);
          this.showToast(`Failed to delete "${assetName}".`, 'error');
        }
      });
  }

  onBulkFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      this.bulkUploadFile = input.files[0];
    }
  }

  downloadTemplate(): void {
    const headers = [
      'itemName',
      'itemCategory',
      'itemType',
      'itemCode',
      'totalQuantity',
      'availableQuantity',
      'unitPrice',
      'location',
      'thresholdQuantity',
      'status'
    ];
    const sampleRow = [
      'Arduino Uno R3',
      'Component',
      'Microcontroller',
      'ARD-UNO-01',
      50,
      45,
      450.00,
      'Rack A - Shelf 2',
      10,
      'AVAILABLE'
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');
    XLSX.writeFile(workbook, 'inventory_bulk_upload_template.xlsx');
    this.showToast('Inventory Excel upload template downloaded!', 'success');
  }

  importAssets(event: Event): void {
    event.preventDefault();

    if (!this.bulkUploadFile) {
      this.showToast('Please choose an Excel file.', 'warning');
      return;
    }

    this.isSubmitting = true;

    this.inventoryService.bulkUpload(this.bulkUploadFile)
      .pipe(finalize(() => this.isSubmitting = false))
      .subscribe({
        next: (response: BulkUploadResponse) => {
          const message =
            `Upload complete! ${response.successCount} succeeded, ${response.failureCount} failed.`;

          this.showToast(
            message,
            response.failureCount > 0 ? 'warning' : 'success'
          );

          if (response.errors && response.errors.length > 0) {
            console.warn('Bulk upload errors:', response.errors);
          }

          this.bulkUploadFile = null;
          this.clearBulkFileInput();
          this.closeModal('bulk');
          this.loadAllAssets();
        },
        error: (error) => {
          console.error('Error uploading bulk file:', error);
          this.showToast('Bulk upload failed.', 'error');
        }
      });
  }

  clearBulkFileInput(): void {
    const input = document.getElementById('excelFile') as HTMLInputElement;

    if (input) {
      input.value = '';
    }
  }

  openExportModal(): void {
    this.selectedExport = 'all';
    this.openModal('export');
  }

  selectExport(type: string): void {
    this.selectedExport = type;
  }

  isExportSelected(type: string): boolean {
    return this.selectedExport === type;
  }

  getExportCount(type: string): number {
    switch (type) {
      case 'all':
        return this.inventory.length;
      case 'Component':
        return this.inventory.filter(i => i.category === 'Component').length;
      case 'Tool':
        return this.inventory.filter(i => i.category === 'Tool').length;
      case 'Equipment':
        return this.inventory.filter(i => i.category === 'Equipment').length;
      default:
        return 0;
    }
  }

  confirmExport(): void {
    let dataToExport: Asset[] = [];
    let fileName = '';

    if (this.selectedExport === 'all') {
      dataToExport = [...this.inventory];
      fileName = 'All_Assets';
    } else {
      dataToExport = this.inventory.filter(
        i => i.category === this.selectedExport
      );
      fileName = this.selectedExport + 's';
    }

    if (dataToExport.length === 0) {
      this.showToast('No assets found to export.', 'warning');
      return;
    }

    this.exportToCSV(dataToExport, fileName);
    this.closeModal('export');
    this.showToast(`Exported ${dataToExport.length} assets successfully!`, 'success');
  }

  exportToCSV(data: Asset[], fileName: string): void {
    const headers = [
      'Sl No.',
      'Asset Name',
      'Category',
      'Make',
      'Specification',
      'Cost',
      'Total Count',
      'Available',
      'Issued',
      'Status',
      'Lab',
      'Cupboard',
      'Shelf 1',
      'Count 1',
      'Shelf 2',
      'Count 2',
      'Return Timeline',
      'Purpose',
      'Comments',
      'Remarks',
      'Item Code',
      'Unit',
      'Created At',
      'Updated At'
    ];

    const rows = data.map(asset => [
      asset.id,
      asset.assetName,
      asset.category,
      asset.make,
      asset.specification,
      asset.cost || '',
      asset.total,
      asset.category === 'Equipment' ? '-' : asset.available,
      asset.category === 'Equipment' ? '-' : asset.issued,
      asset.status,
      asset.lab,
      asset.cupboard || '',
      asset.shelf1 || '',
      asset.count1 || '',
      asset.shelf2 || '',
      asset.count2 || '',
      asset.returnTimeline || '',
      asset.purpose || '',
      asset.comments || '',
      asset.remarks || '',
      asset.itemCode || '',
      asset.unit || 'nos',
      asset.createdAt || '',
      asset.updatedAt || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row =>
        row.map(cell =>
          typeof cell === 'string' && (cell.includes(',') || cell.includes('"'))
            ? `"${cell.replace(/"/g, '""')}"`
            : cell
        ).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], {
      type: 'text/csv;charset=utf-8;'
    });

    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `${fileName}_${new Date().toISOString().split('T')[0]}.csv`
    );

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  showToast(message: string, type: string = 'success'): void {
    const existingToast = document.querySelector('.toast-notification');

    if (existingToast) {
      existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.className = `toast-notification ${type}`;

    const icon = document.createElement('i');

    const iconMap: Record<string, string> = {
      success: 'fa-solid fa-check-circle',
      error: 'fa-solid fa-circle-exclamation',
      warning: 'fa-solid fa-triangle-exclamation',
      info: 'fa-solid fa-circle-info'
    };

    icon.className = iconMap[type] || iconMap['success'];

    const textSpan = document.createElement('span');
    textSpan.textContent = message;

    toast.appendChild(icon);
    toast.appendChild(textSpan);

    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    setTimeout(() => {
      toast.classList.remove('show');

      setTimeout(() => {
        if (toast.parentNode) {
          toast.remove();
        }
      }, 300);
    }, 3000);
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth > 992 && this.isSidebarOpen) {
      this.isSidebarOpen = false;
    }
  }

  flipCard(event: Event): void {
    const card = (event.currentTarget as HTMLElement).closest('.flip-card');

    if (card) {
      card.classList.toggle('flipped');
    }
  }
}