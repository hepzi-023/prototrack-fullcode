package com.ilp.user_service.serviceImpl;
import com.ilp.user_service.repository.UserRepository;
import com.ilp.user_service.entity.BatchEntity;
import com.ilp.user_service.repository.BatchRepository;
import com.ilp.user_service.service.BatchService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.ilp.user_service.exception.BatchDeletionException;


import java.util.List;

@Service
public class BatchServiceImpl implements BatchService {

    @Autowired
    private BatchRepository batchRepository;
    @Autowired
    private UserRepository userRepository;

    @Override
    public BatchEntity createBatch(BatchEntity batch) {
        return batchRepository.save(batch);
    }

    @Override
    public BatchEntity getBatchById(Integer batchId) {
        return batchRepository.findById(batchId).orElse(null);
    }

    @Override
    public List<BatchEntity> getAllBatches() {
        return batchRepository.findAll();
    }

    @Override
    public BatchEntity updateBatch(Integer batchId, BatchEntity batch) {

        BatchEntity existingBatch = batchRepository
                .findById(batchId)
                .orElse(null);

        if (existingBatch == null) {
            return null;
        }

        existingBatch.setBatchName(batch.getBatchName());

        return batchRepository.save(existingBatch);
    }

    @Override
    public void deleteBatch(Integer batchId) {
    	if (userRepository.existsByBatch_BatchId(batchId)) {

    		throw new BatchDeletionException(
    		        "Cannot delete batch. Users are assigned to this batch.");
    	}

    	batchRepository.deleteById(batchId);
        
    }
}