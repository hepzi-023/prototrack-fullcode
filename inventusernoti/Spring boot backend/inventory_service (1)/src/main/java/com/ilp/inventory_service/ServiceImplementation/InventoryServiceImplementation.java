package com.ilp.inventory_service.ServiceImplementation;

import com.ilp.inventory_service.Entity.InventoryEntity;

import com.ilp.inventory_service.Exception.InventoryException;
import com.ilp.inventory_service.Repository.InventoryRepository;
import com.ilp.inventory_service.ServiceInterface.InventoryServiceInterface;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import com.ilp.inventory_service.Dto.BulkUploadResponseDto;
import org.springframework.web.multipart.MultipartFile;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import java.util.ArrayList;
@Service
public class InventoryServiceImplementation
        implements InventoryServiceInterface {

    @Autowired
    private InventoryRepository inventoryRepository;

    @Override
    public BulkUploadResponseDto bulkUpload(
            MultipartFile file) {

        List<String> errors = new ArrayList<>();

        int totalRecords = 0;
        int successCount = 0;
        int failureCount = 0;

        try {

            Workbook workbook =
                    new XSSFWorkbook(file.getInputStream());

            Sheet sheet = workbook.getSheetAt(0);

            boolean header = true;

            for (Row row : sheet) {

                if (header) {
                    header = false;
                    continue;
                }

                totalRecords++;

                try {

                    String itemCode =
                            row.getCell(0).getStringCellValue();

                    String itemName =
                            row.getCell(1).getStringCellValue();

                    String itemCategory =
                            row.getCell(2).getStringCellValue();

                    Integer quantity =
                            (int) row.getCell(3)
                                    .getNumericCellValue();

                    if (inventoryRepository
                            .findByItemCode(itemCode) != null) {

                        throw new RuntimeException(
                                "Duplicate Item Code");
                    }

                    InventoryEntity item =
                            new InventoryEntity();

                    item.setItemCode(itemCode);
                    item.setItemName(itemName);
                    item.setItemCategory(itemCategory);
                    item.setAvailableQuantity(quantity);

                    inventoryRepository.save(item);

                    successCount++;

                } catch (Exception e) {

                    failureCount++;

                    errors.add(
                            "Row "
                                    + (row.getRowNum() + 1)
                                    + " : "
                                    + e.getMessage());
                }
            }

            workbook.close();

        } catch (Exception e) {

            throw new RuntimeException(
                    "Error Reading Excel File");
        }

        BulkUploadResponseDto response =
                new BulkUploadResponseDto();

        response.setTotalRecords(totalRecords);
        response.setSuccessCount(successCount);
        response.setFailureCount(failureCount);
        response.setErrors(errors);

        return response;
    }
    
    @Override
    public String uploadImage(
            Long itemId,
            MultipartFile file) {

        try {

            InventoryEntity item =
                    inventoryRepository.findByItemId(itemId);

            if (item == null) {

                throw new InventoryException(
                        "Inventory Item Not Found");
            }

            item.setItemImage(file.getBytes());

            inventoryRepository.save(item);

            return "Image Uploaded Successfully";

        } catch (Exception e) {

            throw new RuntimeException(
                    "Image Upload Failed");
        }
    }
    
    @Override
    public InventoryEntity saveInventoryItem(
            InventoryEntity inventory) {

        if (inventory == null) {
            throw new InventoryException(
                    "Inventory Item Cannot Be Null");
        }

        if (inventory.getItemCode() == null ||
                inventory.getItemCode().trim().isEmpty()) {

            throw new InventoryException(
                    "Item Code Cannot Be Empty");
        }

        if (inventory.getAvailableQuantity() != null &&
                inventory.getAvailableQuantity() < 0) {

            throw new InventoryException(
                    "Available Quantity Cannot Be Negative");
        }

        return inventoryRepository.save(inventory);
    }

    @Override
    public InventoryEntity getInventoryById(Long itemId) {

        InventoryEntity inventory =
                inventoryRepository.findByItemId(itemId);

        if (inventory == null ||
                Boolean.TRUE.equals(inventory.getIsDeleted())) {

            throw new InventoryException(
                    "Inventory Item Not Found With ID : "
                            + itemId);
        }

        return inventory;
    }

    @Override
    public InventoryEntity getInventoryByCode(
            String itemCode) {

        InventoryEntity inventory =
                inventoryRepository.findByItemCode(itemCode);

        if (inventory == null) {
            throw new InventoryException(
                    "Inventory Item Not Found With Code : "
                            + itemCode);
        }

        return inventory;
    }

    @Override
    public List<InventoryEntity> getAllInventoryItems() {

        List<InventoryEntity> inventoryList =
                inventoryRepository.findByIsDeletedFalse();

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Inventory Items Found");
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> getInventoryByCategory(
            String category) {

        List<InventoryEntity> inventoryList =
                inventoryRepository.getInventoryByCategory(
                        category);

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Inventory Items Found For Category : "
                            + category);
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> searchInventoryByName(
            String itemName) {

        List<InventoryEntity> inventoryList =
                inventoryRepository
                        .findByItemNameContainingIgnoreCase(
                                itemName);

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Inventory Items Found Matching : "
                            + itemName);
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> getInventoryByStatus(
            String status) {

        List<InventoryEntity> inventoryList =
                inventoryRepository.findByStatus(status);

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Inventory Items Found With Status : "
                            + status);
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> getLowStockItems() {

        List<InventoryEntity> inventoryList =
                inventoryRepository.findLowStockItems();

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Low Stock Items Found");
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> getMinimumStockItems() {

        List<InventoryEntity> inventoryList =
                inventoryRepository.findMinimumStockItems();

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Minimum Stock Items Found");
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> getAvailableItems() {

        List<InventoryEntity> inventoryList =
                inventoryRepository.findAvailableItems();

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Available Inventory Items Found");
        }

        return inventoryList;
    }

    @Override
    public List<InventoryEntity> getOutOfStockItems() {

        List<InventoryEntity> inventoryList =
                inventoryRepository.findOutOfStockItems();

        if (inventoryList.isEmpty()) {
            throw new InventoryException(
                    "No Out Of Stock Items Found");
        }

        return inventoryList;
    }

    @Override
    public InventoryEntity checkAvailableStock(
            Long itemId,
            Integer requestedQuantity) {

        InventoryEntity inventory =
                inventoryRepository.findByItemId(itemId);

        if (inventory == null) {
            throw new InventoryException(
                    "Inventory Item Not Found With ID : "
                            + itemId);
        }

        if (inventory.getAvailableQuantity()
                < requestedQuantity) {

            throw new InventoryException(
                    "Requested Quantity "
                            + requestedQuantity
                            + " exceeds Available Quantity "
                            + inventory.getAvailableQuantity());
        }

        return inventory;
    }

    @Override
    public Long countLowStockItems() {

        return inventoryRepository.countLowStockItems();
    }

    @Override
    public Long getTotalAvailableStock() {

        Long totalStock =
                inventoryRepository.getTotalAvailableStock();

        if (totalStock == null) {
            return 0L;
        }

        return totalStock;
    }

    @Override
    public InventoryEntity updateInventoryItem(
            InventoryEntity inventory) {

        if (inventory == null ||
                inventory.getItemId() == null) {

            throw new InventoryException(
                    "Inventory Item ID Cannot Be Null");
        }

        if (!inventoryRepository.existsById(
                inventory.getItemId())) {

            throw new InventoryException(
                    "Inventory Item Not Found With ID : "
                            + inventory.getItemId());
        }

        return inventoryRepository.save(inventory);
    }

    @Override
    public void deleteInventoryItem(Long itemId) {

        InventoryEntity inventory =
                inventoryRepository.findByItemId(itemId);

        if (inventory == null) {

            throw new InventoryException(
                    "Inventory Item Not Found With ID : "
                            + itemId);
        }

        inventory.setIsDeleted(true);

        inventoryRepository.save(inventory);
    }
    
    @Override
    public void softDeleteInventory(Long itemId) {

        InventoryEntity inventory =
                inventoryRepository.findByItemId(itemId);

        if (inventory == null) {

            throw new InventoryException(
                    "Inventory Item Not Found With ID : "
                            + itemId);
        }

        inventory.setIsDeleted(true);

        inventoryRepository.save(inventory);
    }
}