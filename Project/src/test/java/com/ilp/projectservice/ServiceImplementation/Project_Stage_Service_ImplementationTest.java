package com.ilp.projectservice.ServiceImplementation;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import com.ilp.projectservice.Client.DocumentClient;
import com.ilp.projectservice.DTO.DocumentRequestDto;
import com.ilp.projectservice.Entity.Project_Stage_Entity;
import com.ilp.projectservice.Entity.Stage_Master_Entity;
import com.ilp.projectservice.Repository.Project_Stage_Repository;
import com.ilp.projectservice.Repository.Stage_Master_Repository;

@ExtendWith(MockitoExtension.class)
class Project_Stage_Service_ImplementationTest {

    @Mock
    private Project_Stage_Repository repository;

    @Mock
    private Stage_Master_Repository stageMasterRepository;

    @InjectMocks
    private Project_Stage_Service_Implementation service;
    
    @Mock
    private DocumentClient documentClient;

    // =========================
    // initializeProjectStages()
    // =========================

    @Test
    void shouldInitializeProjectStagesSuccessfully() {

        Stage_Master_Entity stage1 = new Stage_Master_Entity();
        stage1.setStageNo(1);

        Stage_Master_Entity stage2 = new Stage_Master_Entity();
        stage2.setStageNo(2);

        when(repository.findByProjectId(1))
                .thenReturn(Collections.emptyList());

        when(stageMasterRepository.findAllByOrderByStageNoAsc())
                .thenReturn(Arrays.asList(stage1, stage2));

        service.initializeProjectStages(1);

        verify(repository, times(2))
                .save(any(Project_Stage_Entity.class));
    }

    @Test
    void shouldThrowExceptionWhenStagesAlreadyInitialized() {

        Project_Stage_Entity stage =
                new Project_Stage_Entity();

        when(repository.findByProjectId(1))
                .thenReturn(List.of(stage));

        RuntimeException exception =
                assertThrows(RuntimeException.class,
                        () -> service.initializeProjectStages(1));

        assertEquals(
                "Stages already initialized for this project",
                exception.getMessage());
    }

    @Test
    void shouldHandleNoStageMasterRecords() {

        when(repository.findByProjectId(1))
                .thenReturn(Collections.emptyList());

        when(stageMasterRepository.findAllByOrderByStageNoAsc())
                .thenReturn(Collections.emptyList());

        service.initializeProjectStages(1);

        verify(repository, never())
                .save(any(Project_Stage_Entity.class));
    }

    // =========================
    // saveProjectStage()
    // =========================

    @Test
    void shouldSaveProjectStageSuccessfully() {

        Project_Stage_Entity stage =
                new Project_Stage_Entity();

        stage.setSubmissionStatus("IN_PROGRESS");
        stage.setStageDeadline(LocalDate.now().plusDays(5));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(stage);

        Project_Stage_Entity result =
                service.saveProjectStage(stage);

        assertNotNull(result);
        assertFalse(Boolean.TRUE.equals(result.getIsOverdue()));
    }

    @Test
    void shouldMarkProjectStageAsOverdue() {

        Project_Stage_Entity stage =
                new Project_Stage_Entity();

        stage.setSubmissionStatus("IN_PROGRESS");
        stage.setStageDeadline(LocalDate.now().minusDays(1));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(stage);

        Project_Stage_Entity result =
                service.saveProjectStage(stage);

        assertTrue(result.getIsOverdue());
    }

    @Test
    void shouldNotMarkApprovedStageAsOverdue() {

        Project_Stage_Entity stage =
                new Project_Stage_Entity();

        stage.setSubmissionStatus("APPROVED");
        stage.setStageDeadline(LocalDate.now().minusDays(3));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(stage);

        Project_Stage_Entity result =
                service.saveProjectStage(stage);

        assertFalse(Boolean.TRUE.equals(result.getIsOverdue()));
    }

    // =========================
    // getProjectStageById()
    // =========================

    @Test
    void shouldReturnProjectStageById() {

        Project_Stage_Entity stage =
                new Project_Stage_Entity();

        stage.setProjectStageId(1L);

        when(repository.findById(1L))
                .thenReturn(Optional.of(stage));

        Project_Stage_Entity result =
                service.getProjectStageById(1L);

        assertNotNull(result);
        assertEquals(1L, result.getProjectStageId());
    }

    @Test
    void shouldReturnNullWhenStageNotFound() {

        when(repository.findById(10L))
                .thenReturn(Optional.empty());

        Project_Stage_Entity result =
                service.getProjectStageById(10L);

        assertNull(result);
    }

    // =========================
    // getAllProjectStages()
    // =========================

    @Test
    void shouldReturnAllProjectStages() {

        when(repository.findAll())
                .thenReturn(List.of(new Project_Stage_Entity()));

        List<Project_Stage_Entity> result =
                service.getAllProjectStages();

        assertEquals(1, result.size());
    }

    @Test
    void shouldReturnEmptyListWhenNoStagesExist() {

        when(repository.findAll())
                .thenReturn(Collections.emptyList());

        List<Project_Stage_Entity> result =
                service.getAllProjectStages();

        assertTrue(result.isEmpty());
    }

    // =========================
    // deleteProjectStage()
    // =========================

    @Test
    void shouldDeleteProjectStage() {

        service.deleteProjectStage(1L);

        verify(repository, times(1))
                .deleteById(1L);
    }

    // =========================
    // updateProjectStage()
    // =========================

    @Test
    void shouldUpdateProjectStageSuccessfully() {

        Project_Stage_Entity existing =
                new Project_Stage_Entity();

        existing.setProjectStageId(1L);
        existing.setVersionNo(1);
        existing.setSubmissionStatus("IN_PROGRESS");

        Project_Stage_Entity update =
                new Project_Stage_Entity();

        update.setSubmissionStatus("APPROVED");
        update.setRemarks("Approved");

        when(repository.findById(1L))
                .thenReturn(Optional.of(existing));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(existing);

        Project_Stage_Entity result =
                service.updateProjectStage(1L, update);

        assertNotNull(result);

        verify(repository)
                .save(existing);
    }

    @Test
    void shouldReturnNullWhenUpdatingNonExistingStage() {

        when(repository.findById(100L))
                .thenReturn(Optional.empty());

        Project_Stage_Entity result =
                service.updateProjectStage(
                        100L,
                        new Project_Stage_Entity());

        assertNull(result);
    }

    @Test
    void shouldIncrementVersionWhenReopened() {

        Project_Stage_Entity existing =
                new Project_Stage_Entity();

        existing.setVersionNo(1);
        existing.setSubmissionStatus("APPROVED");

        Project_Stage_Entity update =
                new Project_Stage_Entity();

        update.setSubmissionStatus("IN_PROGRESS");

        when(repository.findById(1L))
                .thenReturn(Optional.of(existing));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(existing);

        service.updateProjectStage(1L, update);

        assertEquals(2,
                existing.getVersionNo());
    }

    @Test
    void shouldMarkOverdueDuringUpdate() {

        Project_Stage_Entity existing =
                new Project_Stage_Entity();

        existing.setVersionNo(1);
        existing.setSubmissionStatus("IN_PROGRESS");

        Project_Stage_Entity update =
                new Project_Stage_Entity();

        update.setSubmissionStatus("IN_PROGRESS");
        update.setStageDeadline(LocalDate.now().minusDays(1));

        when(repository.findById(1L))
                .thenReturn(Optional.of(existing));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(existing);

        service.updateProjectStage(1L, update);

        assertTrue(existing.getIsOverdue());
    }

    @Test
    void shouldNotMarkApprovedStageAsOverdueDuringUpdate() {

        Project_Stage_Entity existing =
                new Project_Stage_Entity();

        existing.setVersionNo(1);

        Project_Stage_Entity update =
                new Project_Stage_Entity();

        update.setSubmissionStatus("APPROVED");
        update.setStageDeadline(LocalDate.now().minusDays(2));

        when(repository.findById(1L))
                .thenReturn(Optional.of(existing));

        when(repository.save(any(Project_Stage_Entity.class)))
                .thenReturn(existing);

        service.updateProjectStage(1L, update);

        assertFalse(existing.getIsOverdue());
    }
    
    @Test
    void uploadDocument_Success() throws Exception {

        Long projectStageId = 1L;
        Integer uploadedBy = 101;

        MockMultipartFile file =
                new MockMultipartFile(
                        "file",
                        "test.pdf",
                        "application/pdf",
                        "sample data".getBytes());

        Project_Stage_Entity stage =
                new Project_Stage_Entity();

        stage.setVersionNo(1);

        when(repository.findById(projectStageId))
                .thenReturn(Optional.of(stage));

        service.uploadDocument(
                projectStageId,
                uploadedBy,
                file,
                "Test Document");

        verify(documentClient)
                .createDocument(
                        any(DocumentRequestDto.class));
    }
    
    @Test
    void uploadDocument_ProjectStageNotFound() {

        MockMultipartFile file =
                new MockMultipartFile(
                        "file",
                        "test.pdf",
                        "application/pdf",
                        "sample data".getBytes());

        when(repository.findById(1L))
                .thenReturn(Optional.empty());

        RuntimeException exception =
                assertThrows(
                        RuntimeException.class,
                        () -> service.uploadDocument(
                                1L,
                                101,
                                file,
                                "Test Document"));

        assertEquals(
                "Failed to upload document",
                exception.getMessage());
    }
    
    
}