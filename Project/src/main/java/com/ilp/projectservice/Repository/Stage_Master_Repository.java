package com.ilp.projectservice.Repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ilp.projectservice.Entity.Stage_Master_Entity;

public interface Stage_Master_Repository
        extends JpaRepository<Stage_Master_Entity, Long> {

    List<Stage_Master_Entity> findAllByOrderByStageNoAsc();

    Optional<Stage_Master_Entity> findByStageNo(Integer stageNo);

}
