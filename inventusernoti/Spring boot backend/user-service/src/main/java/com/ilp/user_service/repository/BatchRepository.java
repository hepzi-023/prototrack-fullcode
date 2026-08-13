package com.ilp.user_service.repository;

import com.ilp.user_service.entity.BatchEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface BatchRepository extends JpaRepository<BatchEntity, Integer> {

    Optional<BatchEntity> findByBatchName(String batchName);

    boolean existsByBatchName(String batchName);
}