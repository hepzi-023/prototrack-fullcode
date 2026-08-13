package com.ilp.inventory_service.Repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.ilp.inventory_service.Entity.InventoryEntity;

import java.util.List;

@Repository
public interface InventoryRepository extends JpaRepository<InventoryEntity, Long> {

    InventoryEntity findByItemId(Long itemId);

    InventoryEntity findByItemCode(String itemCode);

    List<InventoryEntity> findByItemCategory(String itemCategory);

    List<InventoryEntity> findByItemNameContainingIgnoreCase(String itemName);

    List<InventoryEntity> findByStatus(String status);
    
    List<InventoryEntity> findByIsDeletedFalse();
    
    Optional<InventoryEntity> findByItemIdAndIsDeletedFalse(Long itemId);

    @Query("""
            SELECT i
            FROM InventoryEntity i
            WHERE i.availableQuantity < 10
           """)
    List<InventoryEntity> findLowStockItems();

    @Query("""
            SELECT i
            FROM InventoryEntity i
            WHERE i.availableQuantity <= i.minimumStock
           """)
    List<InventoryEntity> findMinimumStockItems();

    @Query("""
            SELECT i
            FROM InventoryEntity i
            WHERE LOWER(i.itemCategory) = LOWER(:category)
           """)
    List<InventoryEntity> getInventoryByCategory(
            @Param("category") String category);

    @Query("""
            SELECT i
            FROM InventoryEntity i
            WHERE i.availableQuantity > 0
           """)
    List<InventoryEntity> findAvailableItems();

    @Query("""
            SELECT i
            FROM InventoryEntity i
            WHERE i.availableQuantity = 0
           """)
    List<InventoryEntity> findOutOfStockItems();

    @Query("""
            SELECT i
            FROM InventoryEntity i
            WHERE i.itemId = :itemId
            AND i.availableQuantity >= :requestedQuantity
           """)
    InventoryEntity checkAvailableStock(
            @Param("itemId") Long itemId,
            @Param("requestedQuantity") Integer requestedQuantity);

    @Query("""
            SELECT COUNT(i)
            FROM InventoryEntity i
            WHERE i.availableQuantity <= i.minimumStock
           """)
    Long countLowStockItems();

    @Query("""
            SELECT SUM(i.availableQuantity)
            FROM InventoryEntity i
           """)
    Long getTotalAvailableStock();
}