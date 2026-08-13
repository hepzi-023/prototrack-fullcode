package com.ilp.inventory_service.Controller;

import com.ilp.inventory_service.Entity.InventoryEntity;

import com.ilp.inventory_service.ServiceInterface.InventoryServiceInterface;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import org.springframework.web.multipart.MultipartFile;
import com.ilp.inventory_service.Dto.BulkUploadResponseDto;

@RestController
@RequestMapping("/inventory")

public class InventoryController {

    @Autowired
    private InventoryServiceInterface inventoryService;
    
    @PostMapping("/upload-image/{itemId}")
    public String uploadImage(
            @PathVariable Long itemId,
            @RequestParam("file") MultipartFile file) {

        return inventoryService.uploadImage(
                itemId,
                file);
    }
    @PostMapping("/bulk-upload")
    public BulkUploadResponseDto bulkUpload(
            @RequestParam("file") MultipartFile file) {

        return inventoryService.bulkUpload(file);
    }
    @PostMapping("/save")
    public InventoryEntity saveInventoryItem(
            @RequestBody InventoryEntity inventory) {

        return inventoryService.saveInventoryItem(inventory);
    }

    @GetMapping("/{itemId}")
    public InventoryEntity getInventoryById(
            @PathVariable Long itemId) {

        return inventoryService.getInventoryById(itemId);
    }

    @GetMapping("/code/{itemCode}")
    public InventoryEntity getInventoryByCode(
            @PathVariable String itemCode) {

        return inventoryService.getInventoryByCode(itemCode);
    }

    @GetMapping("/all")
    public List<InventoryEntity> getAllInventoryItems() {

        return inventoryService.getAllInventoryItems();
    }

    @GetMapping("/category/{category}")
    public List<InventoryEntity> getInventoryByCategory(
            @PathVariable String category) {

        return inventoryService.getInventoryByCategory(category);
    }

    @GetMapping("/search/{itemName}")
    public List<InventoryEntity> searchInventoryByName(
            @PathVariable String itemName) {

        return inventoryService.searchInventoryByName(itemName);
    }

    @GetMapping("/status/{status}")
    public List<InventoryEntity> getInventoryByStatus(
            @PathVariable String status) {

        return inventoryService.getInventoryByStatus(status);
    }

    @GetMapping("/low-stock")
    public List<InventoryEntity> getLowStockItems() {

        return inventoryService.getLowStockItems();
    }

    @GetMapping("/minimum-stock")
    public List<InventoryEntity> getMinimumStockItems() {

        return inventoryService.getMinimumStockItems();
    }

    @GetMapping("/available")
    public List<InventoryEntity> getAvailableItems() {

        return inventoryService.getAvailableItems();
    }

    @GetMapping("/out-of-stock")
    public List<InventoryEntity> getOutOfStockItems() {

        return inventoryService.getOutOfStockItems();
    }

    @GetMapping("/check-stock/{itemId}/{requestedQuantity}")
    public InventoryEntity checkAvailableStock(
            @PathVariable Long itemId,
            @PathVariable Integer requestedQuantity) {

        return inventoryService.checkAvailableStock(
                itemId,
                requestedQuantity);
    }

    @GetMapping("/low-stock/count")
    public Long countLowStockItems() {

        return inventoryService.countLowStockItems();
    }

    @GetMapping("/total-available-stock")
    public Long getTotalAvailableStock() {

        return inventoryService.getTotalAvailableStock();
    }

    @PutMapping("/update")
    public InventoryEntity updateInventoryItem(
            @RequestBody InventoryEntity inventory) {

        return inventoryService.updateInventoryItem(inventory);
    }

    @DeleteMapping("/delete/{itemId}")
    public String deleteInventoryItem(
            @PathVariable Long itemId) {

        inventoryService.deleteInventoryItem(itemId);

        return "Inventory Item Deleted Successfully";
    }
}