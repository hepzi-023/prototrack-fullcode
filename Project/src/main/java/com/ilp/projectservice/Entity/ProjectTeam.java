package com.ilp.projectservice.Entity;


import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "project_team")
public class ProjectTeam {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "project_id")
    private Integer projectId;

    @Column(name = "project_name", nullable = false, length = 200)
    private String projectName;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    // Foreign key: users.user_id
    @Column(name = "team_leader_id")
    private Integer teamLeaderId;

    // Foreign key: users.user_id
    @Column(name = "faculty_id")
    private Integer facultyId;

    // Foreign key: batch_master.batch_id
    @Column(name = "batch_id")
    private Integer batchId;

    @Column(name = "\"year\"")
    private Integer year;

    @Column(name = "deadline")
    private LocalDate deadline;

    // Valid values: Pending, Ongoing, Completed.
    @Column(name = "project_status", length = 30)
    private String projectStatus = "Pending";

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "is_deleted")
    private Boolean isDeleted = false;
    
    @jakarta.persistence.Transient
    private java.util.List<TeamMember> teamMembers;

    public java.util.List<TeamMember> getTeamMembers() {
        return teamMembers;
    }

    public void setTeamMembers(java.util.List<TeamMember> teamMembers) {
        this.teamMembers = teamMembers;
    }
    
    public ProjectTeam() {
    }
    
    public Boolean getIsDeleted() {
		return isDeleted;
	}

	public void setIsDeleted(Boolean isDeleted) {
		this.isDeleted = isDeleted;
	}

	@PrePersist
    private void applyDefaults() {
        if (projectStatus == null || projectStatus.isBlank()) {
            projectStatus = "Pending";
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (isDeleted == null) {
            isDeleted = false;
        }

    }

    public ProjectTeam(String projectName, String description,
            Integer teamLeaderId, Integer facultyId, Integer batchId,
            Integer year, LocalDate deadline) {
        this.projectName = projectName;
        this.description = description;
        this.teamLeaderId = teamLeaderId;
        this.facultyId = facultyId;
        this.batchId = batchId;
        this.year = year;
        this.deadline = deadline;
    }

	public Integer getProjectId() {
        return projectId;
    }

    public void setProjectId(Integer projectId) {
        this.projectId = projectId;
    }

    public String getProjectName() {
        return projectName;
    }

    public void setProjectName(String projectName) {
        this.projectName = projectName;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Integer getTeamLeaderId() {
        return teamLeaderId;
    }

    public void setTeamLeaderId(Integer teamLeaderId) {
        this.teamLeaderId = teamLeaderId;
    }

    public Integer getFacultyId() {
        return facultyId;
    }

    public void setFacultyId(Integer facultyId) {
        this.facultyId = facultyId;
    }

    public Integer getBatchId() {
        return batchId;
    }

    public void setBatchId(Integer batchId) {
        this.batchId = batchId;
    }

    public Integer getYear() {
        return year;
    }

    public void setYear(Integer year) {
        this.year = year;
    }

    public LocalDate getDeadline() {
        return deadline;
    }

    public void setDeadline(LocalDate deadline) {
        this.deadline = deadline;
    }

    public String getProjectStatus() {
        return projectStatus;
    }

    public void setProjectStatus(String projectStatus) {
        this.projectStatus = projectStatus;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    @Override
    public String toString() {
        return "ProjectTeam{" +
                "projectId=" + projectId +
                ", projectName='" + projectName + '\'' +
                ", teamLeaderId=" + teamLeaderId +
                ", facultyId=" + facultyId +
                ", batchId=" + batchId +
                ", year=" + year +
                ", deadline=" + deadline +
                ", projectStatus='" + projectStatus + '\'' +
                ", createdAt=" + createdAt +
                '}';
    }
}
