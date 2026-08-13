import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
    Inventory,
    DamageReport,
    BulkUploadResponse
} from '../models/inventory';

@Injectable({
    providedIn: 'root'
})
export class InventoryService {

    private inventoryUrl =
        'http://localhost:8081/inventory';

    private damageReportUrl =
        'http://localhost:8081/damage-report';

    constructor(
        private http: HttpClient
    ) { }

    // ====================================
    // INVENTORY APIs
    // ====================================

    saveInventory(
        inventory: Inventory
    ): Observable<Inventory> {
        return this.http.post<Inventory>(
            `${this.inventoryUrl}/save`,
            inventory
        );
    }

    updateInventory(
        inventory: Inventory
    ): Observable<Inventory> {
        return this.http.put<Inventory>(
            `${this.inventoryUrl}/update`,
            inventory
        );
    }

    getInventoryById(
        itemId: number
    ): Observable<Inventory> {
        return this.http.get<Inventory>(
            `${this.inventoryUrl}/${itemId}`
        );
    }

    getInventoryByCode(
        itemCode: string
    ): Observable<Inventory> {
        return this.http.get<Inventory>(
            `${this.inventoryUrl}/code/${itemCode}`
        );
    }

    getAllInventory(): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/all`
        );
    }

    getInventoryByCategory(
        category: string
    ): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/category/${category}`
        );
    }

    searchInventory(
        itemName: string
    ): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/search/${itemName}`
        );
    }

    getInventoryByStatus(
        status: string
    ): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/status/${status}`
        );
    }

    getLowStockItems(): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/low-stock`
        );
    }

    getMinimumStockItems(): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/minimum-stock`
        );
    }

    getAvailableItems(): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/available`
        );
    }

    getOutOfStockItems(): Observable<Inventory[]> {
        return this.http.get<Inventory[]>(
            `${this.inventoryUrl}/out-of-stock`
        );
    }

    checkAvailableStock(
        itemId: number,
        requestedQuantity: number
    ): Observable<Inventory> {
        return this.http.get<Inventory>(
            `${this.inventoryUrl}/check-stock/${itemId}/${requestedQuantity}`
        );
    }

    countLowStockItems(): Observable<number> {
        return this.http.get<number>(
            `${this.inventoryUrl}/low-stock/count`
        );
    }

    getTotalAvailableStock(): Observable<number> {
        return this.http.get<number>(
            `${this.inventoryUrl}/total-available-stock`
        );
    }

    deleteInventory(
        itemId: number
    ): Observable<string> {
        return this.http.delete(
            `${this.inventoryUrl}/delete/${itemId}`,
            { responseType: 'text' }
        );
    }

    // ====================================
    // IMAGE UPLOAD
    // ====================================

    uploadImage(
        itemId: number,
        file: File
    ): Observable<string> {

        const formData = new FormData();
        formData.append('file', file);

        return this.http.post(
            `${this.inventoryUrl}/upload-image/${itemId}`,
            formData,
            { responseType: 'text' }
        );
    }

    // ====================================
    // BULK UPLOAD
    // ====================================

    bulkUpload(
        file: File
    ): Observable<BulkUploadResponse> {

        const formData = new FormData();

        formData.append('file', file);

        return this.http.post<BulkUploadResponse>(
            `${this.inventoryUrl}/bulk-upload`,
            formData
        );
    }

    // ====================================
    // DAMAGE REPORT APIs
    // ====================================

    saveDamageReport(
        damageReport: DamageReport
    ): Observable<DamageReport> {
        return this.http.post<DamageReport>(
            `${this.damageReportUrl}/save`,
            damageReport
        );
    }

    updateDamageReport(
        damageReport: DamageReport
    ): Observable<DamageReport> {
        return this.http.put<DamageReport>(
            `${this.damageReportUrl}/update`,
            damageReport
        );
    }

    getDamageReportById(
        damageId: number
    ): Observable<DamageReport> {
        return this.http.get<DamageReport>(
            `${this.damageReportUrl}/${damageId}`
        );
    }

    getAllDamageReports(): Observable<DamageReport[]> {
        return this.http.get<DamageReport[]>(
            `${this.damageReportUrl}/all`
        );
    }

    getDamageReportsByStatus(
        status: string
    ): Observable<DamageReport[]> {
        return this.http.get<DamageReport[]>(
            `${this.damageReportUrl}/status/${status}`
        );
    }

    getDamageReportsByPriority(
        priority: string
    ): Observable<DamageReport[]> {
        return this.http.get<DamageReport[]>(
            `${this.damageReportUrl}/priority/${priority}`
        );
    }

    getDamageReportsByDamageType(
        damageType: string
    ): Observable<DamageReport[]> {
        return this.http.get<DamageReport[]>(
            `${this.damageReportUrl}/damage-type/${damageType}`
        );
    }

    deleteDamageReport(
        damageId: number
    ): Observable<string> {
        return this.http.delete(
            `${this.damageReportUrl}/delete/${damageId}`,
            { responseType: 'text' }
        );
    }
}
