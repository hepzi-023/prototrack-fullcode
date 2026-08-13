package com.ilp.documentknowledgeservice.serviceImpl;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.ilp.documentknowledgeservice.client.NotificationClient;
import com.ilp.documentknowledgeservice.client.ProjectClient;
import com.ilp.documentknowledgeservice.dto.EnquiryManagementRequestDto;
import com.ilp.documentknowledgeservice.dto.EnquiryManagementResponseDto;
import com.ilp.documentknowledgeservice.dto.NotificationRequestDto;
import com.ilp.documentknowledgeservice.dto.ProjectTeamResponseDto;
import com.ilp.documentknowledgeservice.entity.EnquiryManagementEntity;
import com.ilp.documentknowledgeservice.exception.EnquiryManagementException;
import com.ilp.documentknowledgeservice.mapper.EnquiryManagementMapper;
import com.ilp.documentknowledgeservice.repository.EnquiryManagementRepository;
import com.ilp.documentknowledgeservice.service.EnquiryManagementService;

@Service
public class EnquiryManagementServiceImpl
        implements EnquiryManagementService {

    private static final Logger log = LoggerFactory.getLogger(EnquiryManagementServiceImpl.class);

    private final EnquiryManagementRepository repository;
    private final EnquiryManagementMapper mapper;
    private final NotificationClient notificationClient;
    private final ProjectClient projectClient;

    public EnquiryManagementServiceImpl(
            EnquiryManagementRepository repository,
            EnquiryManagementMapper mapper,
            NotificationClient notificationClient,
            ProjectClient projectClient) {

        this.repository = repository;
        this.mapper = mapper;
        this.notificationClient = notificationClient;
        this.projectClient = projectClient;
    }

    @Override
    public EnquiryManagementResponseDto createEnquiry(
            EnquiryManagementRequestDto request) {

        if (request == null) {
            throw new IllegalArgumentException("Enquiry request cannot be null");
        }

        // 1. Verify project exists using Project FeignClient
        ProjectTeamResponseDto project;
        try {
            project = projectClient.getProjectById(request.getProjectId());
        } catch (Exception ex) {
            log.error("Error fetching project with id: {}", request.getProjectId(), ex);
            throw new EnquiryManagementException("Project not found with id: " + request.getProjectId());
        }

        if (project == null || project.getProjectId() == null) {
            throw new EnquiryManagementException("Project not found with id: " + request.getProjectId());
        }

        // 2. Verify faculty is assigned to the project
        Integer facultyId = project.getFacultyId();
        if (facultyId == null) {
            throw new EnquiryManagementException("No faculty assigned to project id: " + request.getProjectId());
        }

        // 3. Save Enquiry with projectId (do NOT store facultyId in enquiry table)
        EnquiryManagementEntity enquiry = mapper.toEntity(request);
        enquiry.setEnquiryStatus("In Progress");
        enquiry.setCreatedAt(LocalDateTime.now());

        EnquiryManagementEntity savedEnquiry = repository.save(enquiry);

        // 4. Send notification to the facultyId obtained from Project Service
        try {
            NotificationRequestDto notification = new NotificationRequestDto();
            notification.setUserId(facultyId);
            notification.setTitle("New Enquiry Received");
            notification.setMessage("A student has raised a new enquiry for project: " + project.getProjectName());
            notification.setNotificationType("ENQUIRY");
            notification.setModuleName("Enquiry Management");
            notification.setReferenceId(savedEnquiry.getEnquiryId());
            notification.setPriority("Medium");

            notificationClient.createNotification(notification);
        } catch (Exception ex) {
            log.warn("Failed to send notification to faculty: {}", facultyId, ex);
        }

        // 5. Return response containing projectId and projectName
        return mapper.toResponse(savedEnquiry, project.getProjectName());
    }

    @Override
    public List<EnquiryManagementResponseDto> getAllEnquiries() {

        List<EnquiryManagementEntity> enquiries = repository.findAll();

        return enquiries.stream().map(enquiry -> {
            String projectName = getProjectNameQuietly(enquiry.getProjectId());
            return mapper.toResponse(enquiry, projectName);
        }).collect(Collectors.toList());
    }

    @Override
    public EnquiryManagementResponseDto getEnquiryById(
            Integer enquiryId) {

        EnquiryManagementEntity enquiry = repository.findById(enquiryId)
                .orElseThrow(() ->
                        new EnquiryManagementException(
                                "Enquiry not found with id: " + enquiryId));

        String projectName = getProjectNameQuietly(enquiry.getProjectId());

        return mapper.toResponse(enquiry, projectName);
    }

    @Override
    public List<EnquiryManagementResponseDto> getEnquiriesByUserId(
            Integer userId) {

        List<EnquiryManagementEntity> enquiries = repository.findByUserId(userId);

        return enquiries.stream().map(enquiry -> {
            String projectName = getProjectNameQuietly(enquiry.getProjectId());
            return mapper.toResponse(enquiry, projectName);
        }).collect(Collectors.toList());
    }

    @Override
    public List<EnquiryManagementResponseDto> getEnquiriesByFacultyId(
            Integer facultyId) {

        // 1. Call Project Service to get all projects assigned to this faculty
        List<ProjectTeamResponseDto> projects;
        try {
            projects = projectClient.getProjectsByFaculty(facultyId);
        } catch (Exception ex) {
            log.error("Error fetching projects for faculty id: {}", facultyId, ex);
            return Collections.emptyList();
        }

        if (projects == null || projects.isEmpty()) {
            return Collections.emptyList();
        }

        // 2. Extract projectIds and map projectId -> projectName
        Map<Integer, String> projectMap = projects.stream()
                .filter(p -> p != null && p.getProjectId() != null)
                .collect(Collectors.toMap(
                        ProjectTeamResponseDto::getProjectId,
                        p -> p.getProjectName() != null ? p.getProjectName() : "",
                        (existing, replacement) -> existing
                ));

        List<Integer> projectIds = new ArrayList<>(projectMap.keySet());
        if (projectIds.isEmpty()) {
            return Collections.emptyList();
        }

        // 3. Find all enquiries belonging to those projectIds in a single query
        List<EnquiryManagementEntity> enquiries = repository.findByProjectIdIn(projectIds);

        // 4. Map to response DTO with projectName included
        return enquiries.stream().map(enquiry -> {
            String projectName = projectMap.get(enquiry.getProjectId());
            return mapper.toResponse(enquiry, projectName);
        }).collect(Collectors.toList());
    }

    @Override
    public EnquiryManagementResponseDto facultyReply(
            Integer enquiryId,
            String facultyComment) {

        EnquiryManagementEntity enquiry = repository.findById(enquiryId)
                .orElseThrow(() ->
                        new EnquiryManagementException(
                                "Enquiry not found with id: " + enquiryId));

        enquiry.setFacultyComment(facultyComment);
        enquiry.setEnquiryStatus("Closed");
        enquiry.setRepliedAt(LocalDateTime.now());

        EnquiryManagementEntity updatedEnquiry = repository.save(enquiry);

        // Notify Student
        try {
            NotificationRequestDto notification = new NotificationRequestDto();
            notification.setUserId(updatedEnquiry.getUserId());
            notification.setTitle("Enquiry Reply Received");
            notification.setMessage("Faculty has replied to your enquiry.");
            notification.setNotificationType("ENQUIRY_REPLY");
            notification.setModuleName("Enquiry Management");
            notification.setReferenceId(updatedEnquiry.getEnquiryId());
            notification.setPriority("Medium");

            notificationClient.createNotification(notification);
        } catch (Exception ex) {
            log.warn("Failed to send notification to student: {}", updatedEnquiry.getUserId(), ex);
        }

        String projectName = getProjectNameQuietly(updatedEnquiry.getProjectId());

        return mapper.toResponse(updatedEnquiry, projectName);
    }

    @Override
    public void deleteEnquiry(Integer enquiryId) {

        if (!repository.existsById(enquiryId)) {
            throw new EnquiryManagementException(
                    "Enquiry not found with id: " + enquiryId);
        }

        repository.deleteById(enquiryId);
    }

    private String getProjectNameQuietly(Integer projectId) {
        if (projectId == null) {
            return null;
        }
        try {
            ProjectTeamResponseDto project = projectClient.getProjectById(projectId);
            return project != null ? project.getProjectName() : null;
        } catch (Exception ex) {
            log.warn("Failed to fetch project name for projectId: {}", projectId, ex);
            return null;
        }
    }
}