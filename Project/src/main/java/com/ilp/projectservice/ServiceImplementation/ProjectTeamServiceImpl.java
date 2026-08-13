package com.ilp.projectservice.ServiceImplementation;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.ilp.projectservice.DTO.BulkUploadError;
import com.ilp.projectservice.DTO.BulkUploadResult;
import com.ilp.projectservice.DTO.ProjectImportRowDto;
import com.ilp.projectservice.DTO.TeamMemberImportRowDto;
import com.ilp.projectservice.Entity.ProjectTeam;
import com.ilp.projectservice.Entity.TeamMember;
import com.ilp.projectservice.Exception.BadRequestException;
import com.ilp.projectservice.Exception.BulkUploadException;
import com.ilp.projectservice.Exception.BusinessException;
import com.ilp.projectservice.Exception.ResourceNotFoundException;
import com.ilp.projectservice.Repository.ProjectTeamRepository;
import com.ilp.projectservice.Repository.TeamMemberRepository;
import com.ilp.projectservice.Service.ProjectTeamService;

@Service
@Transactional
public class ProjectTeamServiceImpl implements ProjectTeamService {

    private static final String PROJECTS_SHEET = "Projects";
    private static final String MEMBERS_SHEET = "TeamMembers";

    private static final Set<String> VALID_STATUSES =
            Set.of("Pending", "Ongoing", "Completed");

    private static final Set<String> VALID_MEMBER_ROLES = 
            Set.of("Scrum", "Member");

    private final ProjectTeamRepository projectTeamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final DataFormatter formatter = new DataFormatter(Locale.ENGLISH);

    public ProjectTeamServiceImpl(
            ProjectTeamRepository projectTeamRepository,
            TeamMemberRepository teamMemberRepository) {
        this.projectTeamRepository = projectTeamRepository;
        this.teamMemberRepository = teamMemberRepository;
    }
    
    @Override
    public void hardDeleteProject(
            Integer projectId) {

        ProjectTeam project =
                projectTeamRepository
                        .findById(projectId)
                        .orElseThrow(() ->
                                new ResourceNotFoundException(
                                        "Project",
                                        projectId));

        projectTeamRepository.delete(project);
    }
    
    private void checkTraineeAvailability(Integer traineeId, Integer targetProjectId) {
        List<TeamMember> activeAssignments = teamMemberRepository.findByTraineeIdAndIsDeletedFalse(traineeId);
        for (TeamMember assignment : activeAssignments) {
            if (targetProjectId != null && targetProjectId.equals(assignment.getProjectId())) {
                continue;
            }
            projectTeamRepository.findByProjectIdAndIsDeletedFalse(assignment.getProjectId())
                    .ifPresent(project -> {
                        if (!"Completed".equalsIgnoreCase(project.getProjectStatus())) {
                            throw new BusinessException("Trainee with ID " + traineeId +
                                    " is already assigned to an active project '" + project.getProjectName() +
                                    "' and cannot join a new project until the current one is completed.");
                        }
                    });
        }
    }

    @Override
    public ProjectTeam createProject(ProjectTeam projectTeam) {
        validateProject(projectTeam);
        projectTeam.setProjectId(null);

        if (projectTeam.getProjectStatus() == null
                || projectTeam.getProjectStatus().isBlank()) {
            projectTeam.setProjectStatus("Pending");
        }

        projectTeam.setProjectStatus(
                normalizeValue(projectTeam.getProjectStatus(), VALID_STATUSES));
        
        ProjectTeam savedProject = projectTeamRepository.save(projectTeam);

        if (projectTeam.getTeamMembers() != null && !projectTeam.getTeamMembers().isEmpty()) {
            for (TeamMember member : projectTeam.getTeamMembers()) {
                checkTraineeAvailability(member.getTraineeId(), null);
                member.setProjectId(savedProject.getProjectId());
                if (member.getIsDeleted() == null) {
                    member.setIsDeleted(false);
                }
                teamMemberRepository.save(member);
            }
            savedProject.setTeamMembers(projectTeam.getTeamMembers());
        }

        return savedProject;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> getAllProjects() {
    	return projectTeamRepository.findByIsDeletedFalse();

    }

    @Override
    @Transactional(readOnly = true)
    public ProjectTeam getProjectById(Integer projectId) {
        return findProjectById(projectId);
    }

    @Override
    public ProjectTeam updateProject(
            Integer projectId,
            ProjectTeam projectTeam) {
        validateProject(projectTeam);
        ProjectTeam existingProject = findProjectById(projectId);

        String status = projectTeam.getProjectStatus();
        if (status == null || status.isBlank()) {
            status = existingProject.getProjectStatus();
        }
        status = normalizeRequiredStatus(status);

        existingProject.setProjectName(projectTeam.getProjectName().trim());
        existingProject.setDescription(projectTeam.getDescription());
        existingProject.setTeamLeaderId(projectTeam.getTeamLeaderId());
        existingProject.setFacultyId(projectTeam.getFacultyId());
        existingProject.setBatchId(projectTeam.getBatchId());
        existingProject.setYear(projectTeam.getYear());
        existingProject.setDeadline(projectTeam.getDeadline());
        existingProject.setProjectStatus(status);

        return projectTeamRepository.save(existingProject);
    }

    @Override
    public ProjectTeam updateProjectStatus(
            Integer projectId,
            String projectStatus) {
        ProjectTeam existingProject = findProjectById(projectId);
        existingProject.setProjectStatus(normalizeRequiredStatus(projectStatus));
        return projectTeamRepository.save(existingProject);
    }

    @Override
    public void deleteProject(Integer projectId) {
    	ProjectTeam project =
    	        findProjectById(projectId);

    	project.setIsDeleted(true);

    	projectTeamRepository.save(project);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> getProjectsByStatus(String projectStatus) {
    	return projectTeamRepository
    	        .findByProjectStatusAndIsDeletedFalse(
    	                normalizeRequiredStatus(projectStatus));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> getProjectsByTeamLeader(Integer teamLeaderId) {
    	return projectTeamRepository
    	        .findByTeamLeaderIdAndIsDeletedFalse(teamLeaderId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> getProjectsByFaculty(Integer facultyId) {
    	return projectTeamRepository
    	        .findByFacultyIdAndIsDeletedFalse(facultyId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> getProjectsByBatch(Integer batchId) {
    	return projectTeamRepository
    	        .findByBatchIdAndIsDeletedFalse(batchId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> getProjectsByYear(Integer year) {
    	return projectTeamRepository
    	        .findByYearAndIsDeletedFalse(year);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectTeam> searchProjectsByName(String projectName) {
        if (projectName == null || projectName.isBlank()) {
            return projectTeamRepository.findByIsDeletedFalse();
        }
        return projectTeamRepository
                .findByProjectNameContainingIgnoreCaseAndIsDeletedFalse(
                        projectName.trim());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public BulkUploadResult uploadProjectTeamsAndMembers(MultipartFile file) {
        validateExcelFile(file);
        ParsedWorkbook parsed = parseWorkbook(file);

        List<BulkUploadError> errors = validateWorkbook(
                parsed.projects(), parsed.members());
        if (!errors.isEmpty()) {
            throw new BulkUploadException(
                    "Excel validation failed. No records were inserted.",
                    errors);
        }

        Map<String, Integer> generatedProjectIds = new LinkedHashMap<>();

        for (ProjectImportRowDto row : parsed.projects()) {
            ProjectTeam savedProject = projectTeamRepository.save(
                    toProjectEntity(row));
            generatedProjectIds.put(
                    row.projectReference(), savedProject.getProjectId());
        }
        projectTeamRepository.flush();

        for (TeamMemberImportRowDto row : parsed.members()) {
            Integer generatedProjectId =
                    generatedProjectIds.get(row.projectReference());

            TeamMember member = new TeamMember(
                    generatedProjectId,
                    row.traineeId(),
                    normalizeValue(row.memberRole(), VALID_MEMBER_ROLES));
            teamMemberRepository.save(member);
        }
        teamMemberRepository.flush();

        return new BulkUploadResult(
                true,
                parsed.projects().size(),
                parsed.members().size(),
                "Bulk upload completed successfully",
                Map.copyOf(generatedProjectIds));
    }

    private ParsedWorkbook parseWorkbook(MultipartFile file) {
        try (InputStream inputStream = file.getInputStream();
                Workbook workbook = WorkbookFactory.create(inputStream)) {

            Sheet projectsSheet = workbook.getSheet(PROJECTS_SHEET);
            Sheet membersSheet = workbook.getSheet(MEMBERS_SHEET);
            List<BulkUploadError> errors = new ArrayList<>();

            if (projectsSheet == null) {
                errors.add(new BulkUploadError(
                        PROJECTS_SHEET, 0, "Required sheet is missing"));
            }
            if (membersSheet == null) {
                errors.add(new BulkUploadError(
                        MEMBERS_SHEET, 0, "Required sheet is missing"));
            }
            if (!errors.isEmpty()) {
                throw new BulkUploadException(
                        "Excel structure validation failed.", errors);
            }

            validateHeaders(projectsSheet, membersSheet);
            return new ParsedWorkbook(
                    readProjects(projectsSheet),
                    readMembers(membersSheet));
        } catch (BulkUploadException exception) {
            throw exception;
        } catch (IOException | RuntimeException exception) {
            throw new BadRequestException(
                    "Unable to read the Excel workbook", exception);
        }
    }

    private void validateHeaders(Sheet projects, Sheet members) {
        List<BulkUploadError> errors = new ArrayList<>();
        checkHeaders(projects, PROJECTS_SHEET, new String[] {
                "projectReference", "projectName", "description",
                "teamLeaderId", "facultyId", "batchId", "year",
                "deadline", "projectStatus"}, errors);
        checkHeaders(members, MEMBERS_SHEET, new String[] {
                "projectReference", "traineeId", "memberRole"}, errors);

        if (!errors.isEmpty()) {
            throw new BulkUploadException(
                    "Excel header validation failed.", errors);
        }
    }

    private void checkHeaders(
            Sheet sheet,
            String sheetName,
            String[] expected,
            List<BulkUploadError> errors) {
        Row header = sheet.getRow(0);
        if (header == null) {
            errors.add(new BulkUploadError(
                    sheetName, 1, "Header row is missing"));
            return;
        }

        for (int index = 0; index < expected.length; index++) {
            String actual = text(header.getCell(index));
            if (!expected[index].equalsIgnoreCase(actual)) {
                errors.add(new BulkUploadError(
                        sheetName,
                        1,
                        "Column " + (index + 1) + " must be '"
                                + expected[index] + "'"));
            }
        }
    }

    private List<ProjectImportRowDto> readProjects(Sheet sheet) {
        List<ProjectImportRowDto> rows = new ArrayList<>();
        for (int index = 1; index <= sheet.getLastRowNum(); index++) {
            Row row = sheet.getRow(index);
            if (row == null || isEmpty(row)) {
                continue;
            }
            rows.add(new ProjectImportRowDto(
                    index + 1,
                    text(row.getCell(0)),
                    text(row.getCell(1)),
                    nullableText(row.getCell(2)),
                    integer(row.getCell(3)),
                    integer(row.getCell(4)),
                    integer(row.getCell(5)),
                    integer(row.getCell(6)),
                    date(row.getCell(7)),
                    text(row.getCell(8))));
        }
        return rows;
    }

    private List<TeamMemberImportRowDto> readMembers(Sheet sheet) {
        List<TeamMemberImportRowDto> rows = new ArrayList<>();
        for (int index = 1; index <= sheet.getLastRowNum(); index++) {
            Row row = sheet.getRow(index);
            if (row == null || isEmpty(row)) {
                continue;
            }
            rows.add(new TeamMemberImportRowDto(
                    index + 1,
                    text(row.getCell(0)),
                    integer(row.getCell(1)),
                    text(row.getCell(2))));
        }
        return rows;
    }

    private List<BulkUploadError> validateWorkbook(
            List<ProjectImportRowDto> projects,
            List<TeamMemberImportRowDto> members) {
        List<BulkUploadError> errors = new ArrayList<>();
        Map<String, ProjectImportRowDto> projectsByReference = new HashMap<>();

        if (projects.isEmpty()) {
            addError(errors, PROJECTS_SHEET, 0,
                    "At least one project is required");
        }

        for (ProjectImportRowDto row : projects) {
            if (isBlank(row.projectReference())) {
                addError(errors, PROJECTS_SHEET, row.rowNumber(),
                        "projectReference is required");
            } else if (projectsByReference.putIfAbsent(
                    row.projectReference(), row) != null) {
                addError(errors, PROJECTS_SHEET, row.rowNumber(),
                        "Duplicate projectReference: " + row.projectReference());
            }

            if (isBlank(row.projectName())) {
                addError(errors, PROJECTS_SHEET, row.rowNumber(),
                        "projectName is required");
            } else if (row.projectName().trim().length() > 200) {
                addError(errors, PROJECTS_SHEET, row.rowNumber(),
                        "projectName cannot exceed 200 characters");
            }
            if (row.year() == null) {
                addError(errors, PROJECTS_SHEET, row.rowNumber(),
                        "year must be a valid integer");
            }

            if (row.deadline() == null) {

                addError(errors,
                        PROJECTS_SHEET,
                        row.rowNumber(),
                        "deadline is required");

            } else if (row.deadline().isBefore(LocalDate.now())) {

                addError(errors,
                        PROJECTS_SHEET,
                        row.rowNumber(),
                        "deadline cannot be in the past");
            }

            if (normalizeValue(row.projectStatus(),
                    VALID_STATUSES) == null) {

                addError(errors, PROJECTS_SHEET,
                        row.rowNumber(),
                        "projectStatus must be Pending, Ongoing, or Completed");
            }
        }
        
        Set<String> memberKeys = new HashSet<>();
        Map<String, Integer> scrumCounts = new HashMap<>();

        for (TeamMemberImportRowDto row : members) {
            if (isBlank(row.projectReference())) {
                addError(errors, MEMBERS_SHEET, row.rowNumber(),
                        "projectReference is required");
            } else if (!projectsByReference.containsKey(row.projectReference())) {
                addError(errors, MEMBERS_SHEET, row.rowNumber(),
                        "Unknown projectReference: " + row.projectReference());
            }

            if (row.traineeId() == null) {
                addError(errors, MEMBERS_SHEET, row.rowNumber(),
                        "traineeId must be a valid integer");
            } else {
                List<TeamMember> activeAssignments = teamMemberRepository.findByTraineeIdAndIsDeletedFalse(row.traineeId());
                for (TeamMember assignment : activeAssignments) {
                    projectTeamRepository.findByProjectIdAndIsDeletedFalse(assignment.getProjectId())
                            .ifPresent(project -> {
                                if (!"Completed".equalsIgnoreCase(project.getProjectStatus())) {
                                    addError(errors, MEMBERS_SHEET, row.rowNumber(),
                                            "Trainee with ID " + row.traineeId() + 
                                            " is already assigned to an active project '" + project.getProjectName() + "'");
                                }
                            });
                }
            }

            String role = normalizeValue(row.memberRole(), VALID_MEMBER_ROLES);
            if (role == null) {
                addError(errors, MEMBERS_SHEET, row.rowNumber(),
                        "memberRole must be Scrum or Member");
            } else if ("Scrum".equals(role)) {
                scrumCounts.merge(row.projectReference(), 1, Integer::sum);
            }

            if (!isBlank(row.projectReference()) && row.traineeId() != null) {
                String key = row.projectReference() + ":" + row.traineeId();
                if (!memberKeys.add(key)) {
                    addError(errors, MEMBERS_SHEET, row.rowNumber(),
                            "Duplicate trainee in project: " + row.traineeId());
                }
            }
        }

        for (Map.Entry<String, ProjectImportRowDto> entry
                : projectsByReference.entrySet()) {
            int scrumCount = scrumCounts.getOrDefault(entry.getKey(), 0);
            if (scrumCount != 1) {
                addError(errors, PROJECTS_SHEET,
                        entry.getValue().rowNumber(),
                        "Project " + entry.getKey()
                                + " must have exactly one Scrum; found "
                                + scrumCount);
            }
        }
        return errors;
    }

    private ProjectTeam toProjectEntity(
            ProjectImportRowDto row) {

        ProjectTeam project =
                new ProjectTeam();

        project.setProjectName(
                row.projectName().trim());

        project.setDescription(
                row.description());

        project.setTeamLeaderId(
                row.teamLeaderId());

        project.setFacultyId(
                row.facultyId());

        project.setBatchId(
                row.batchId());

        project.setYear(
                row.year());

        project.setDeadline(
                row.deadline());

        project.setProjectStatus(
                normalizeValue(
                        row.projectStatus(),
                        VALID_STATUSES));

        return project;
    }

    private ProjectTeam findProjectById(Integer projectId) {
        if (projectId == null) {
            throw new BadRequestException("Project ID is required");
        }
        return projectTeamRepository
                .findByProjectIdAndIsDeletedFalse(projectId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Project", projectId));
    }

    private void validateProject(ProjectTeam projectTeam) {

        if (projectTeam == null) {
            throw new BadRequestException(
                    "Project details are required");
        }

        if (projectTeam.getProjectName() == null
                || projectTeam.getProjectName().isBlank()) {
            throw new BadRequestException(
                    "Project name is required");
        }

        String projectName =
                projectTeam.getProjectName().trim();

        if (projectName.length() > 200) {
            throw new BadRequestException(
                    "Project name cannot exceed 200 characters");
        }

        projectTeam.setProjectName(projectName);

        if (projectTeam.getDeadline() == null) {
            throw new BadRequestException(
                    "Project deadline is required");
        }

        if (!projectTeam.getDeadline()
                .isAfter(LocalDate.now())) {

            throw new BadRequestException(
                    "Deadline must be greater than current date");
        }
    }
    private String normalizeRequiredStatus(String projectStatus) {
        String normalized = normalizeValue(projectStatus, VALID_STATUSES);
        if (normalized == null) {
            throw new BadRequestException(
                    "Project status must be Pending, Ongoing, or Completed");
        }
        return normalized;
    }

    private void validateExcelFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Excel file is required");
        }
        String fileName = file.getOriginalFilename();
        if (fileName == null
                || !fileName.toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
            throw new BadRequestException("Only .xlsx files are allowed");
        }
    }

    private String text(Cell cell) {
        return cell == null ? "" : formatter.formatCellValue(cell).trim();
    }

    private String nullableText(Cell cell) {
        String value = text(cell);
        return value.isBlank() ? null : value;
    }

    private Integer integer(Cell cell) {
        if (cell == null || cell.getCellType() == CellType.BLANK) {
            return null;
        }
        try {
            if (cell.getCellType() == CellType.NUMERIC) {
                double value = cell.getNumericCellValue();
                if (value != Math.rint(value)) {
                    return null;
                }
                return Math.toIntExact((long) value);
            }
            return Integer.valueOf(text(cell));
        } catch (NumberFormatException | ArithmeticException exception) {
            return null;
        }
    }

    private LocalDate date(Cell cell) {
        if (cell == null || cell.getCellType() == CellType.BLANK) {
            return null;
        }
        try {
            if (cell.getCellType() == CellType.NUMERIC
                    && DateUtil.isCellDateFormatted(cell)) {
                return cell.getLocalDateTimeCellValue().toLocalDate();
            }
            return LocalDate.parse(text(cell));
        } catch (DateTimeParseException | IllegalStateException exception) {
            return null;
        }
    }

    private boolean isEmpty(Row row) {
        if (row.getFirstCellNum() < 0) {
            return true;
        }
        for (int index = row.getFirstCellNum();
                index < row.getLastCellNum(); index++) {
            if (!text(row.getCell(index)).isBlank()) {
                return false;
            }
        }
        return true;
    }

    private String normalizeValue(String value, Set<String> allowedValues) {
        if (isBlank(value)) {
            return null;
        }
        String trimmed = value.trim();
        return allowedValues.stream()
                .filter(item -> item.equalsIgnoreCase(trimmed))
                .findFirst()
                .orElse(null);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private void addError(
            List<BulkUploadError> errors,
            String sheet,
            int row,
            String message) {
        errors.add(new BulkUploadError(sheet, row, message));
    }

    private record ParsedWorkbook(
            List<ProjectImportRowDto> projects,
            List<TeamMemberImportRowDto> members) {
    }
}

