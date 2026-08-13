import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProjectService } from '../../../core/services/project.service';
import { ProjectTeamDto } from '../../../core/models/project';

@Component({
  selector: 'app-completed-projects',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './completed-projects.component.html',
  styleUrl: './completed-projects.component.css'
})
export class CompletedProjectsComponent implements OnInit {

  constructor(private projectService: ProjectService) {}

  // =========================================================
  // PROJECT DATA
  // =========================================================

  projects: ProjectTeamDto[] = [];
  filteredProjects: ProjectTeamDto[] = [];
  paginatedProjects: ProjectTeamDto[] = [];

  // =========================================================
  // FILTERS
  // =========================================================

  searchQuery: string = '';
  selectedStatus: string = '';
  sortBy: string = 'recent';

  // =========================================================
  // STATISTICS
  // =========================================================

  lastCompletedProjectName: string = '';
  lastCompletedDate: string = '';

  // =========================================================
  // PROJECT DETAILS
  // =========================================================

  selectedProject: ProjectTeamDto | null = null;

  // =========================================================
  // PAGINATION
  // =========================================================

  currentPage: number = 1;
  pageSize: number = 10;
  totalPages: number = 1;
  paginationStart: number = 0;
  paginationEnd: number = 0;

  // =========================================================
  // INITIALIZATION
  // =========================================================

  ngOnInit(): void {

    this.projectService.getAllProjects().subscribe({

      next: (projects: ProjectTeamDto[]) => {

        this.projects = projects.filter(
          project =>
            project.projectStatus?.toLowerCase() === 'completed'
        );

        this.filteredProjects = [...this.projects];

        this.calculateStats();
        this.sortProjects();
      },

      error: (error) => {

        console.error(
          'Error loading completed projects:',
          error
        );

        this.projects = [];
        this.filteredProjects = [];
        this.paginatedProjects = [];
      }
    });
  }

  // =========================================================
  // CALCULATE STATISTICS
  // =========================================================

  calculateStats(): void {

    if (this.projects.length > 0) {

      const sorted = [...this.projects].sort((a, b) => {

        return (
          new Date(b.deadline).getTime() -
          new Date(a.deadline).getTime()
        );
      });

      this.lastCompletedProjectName = sorted[0].projectName;
      this.lastCompletedDate = sorted[0].deadline;

    } else {

      this.lastCompletedProjectName = '';
      this.lastCompletedDate = '';
    }
  }

  // =========================================================
  // FILTER PROJECTS
  // =========================================================

  filterProjects(): void {

    this.currentPage = 1;

    const search = this.searchQuery
      .toLowerCase()
      .trim();

    const status = this.selectedStatus
      .toLowerCase();

    this.filteredProjects = this.projects.filter((project) => {

      // Search by project name or description
      const matchesSearch =
        search === '' ||
        project.projectName?.toLowerCase().includes(search) ||
        project.description?.toLowerCase().includes(search);

      // Status filter
      const matchesStatus =
        this.selectedStatus === '' ||
        project.projectStatus?.toLowerCase() === status;

      return (
        matchesSearch &&
        matchesStatus
      );
    });

    this.sortProjects();
  }

  // =========================================================
  // SORT PROJECTS
  // =========================================================

  sortProjects(): void {

    this.filteredProjects.sort((a, b) => {

      const timeA =
        new Date(a.deadline).getTime();

      const timeB =
        new Date(b.deadline).getTime();

      if (this.sortBy === 'recent') {

        return timeB - timeA;
      }

      return timeA - timeB;
    });

    this.currentPage = 1;
    this.updatePagination();
  }

  // =========================================================
  // UPDATE PAGINATION
  // =========================================================

  updatePagination(): void {

    this.totalPages = Math.max(
      1,
      Math.ceil(
        this.filteredProjects.length /
        this.pageSize
      )
    );

    if (this.currentPage > this.totalPages) {

      this.currentPage = this.totalPages;
    }

    if (this.currentPage < 1) {

      this.currentPage = 1;
    }

    const startIndex =
      (this.currentPage - 1) *
      this.pageSize;

    const endIndex =
      startIndex +
      this.pageSize;

    this.paginatedProjects =
      this.filteredProjects.slice(
        startIndex,
        endIndex
      );

    if (this.filteredProjects.length === 0) {

      this.paginationStart = 0;
      this.paginationEnd = 0;

    } else {

      this.paginationStart =
        startIndex + 1;

      this.paginationEnd =
        Math.min(
          endIndex,
          this.filteredProjects.length
        );
    }
  }

  // =========================================================
  // COMPACT PAGINATION
  // =========================================================

  get paginationPages(): (number | string)[] {

    const total = this.totalPages;
    const current = this.currentPage;

    if (total <= 7) {

      return Array.from(
        { length: total },
        (_, index) => index + 1
      );
    }

    const pages: (number | string)[] = [];

    pages.push(1);

    if (current > 4) {

      pages.push('...');
    }

    const startPage =
      Math.max(2, current - 2);

    const endPage =
      Math.min(total - 1, current + 2);

    for (
      let page = startPage;
      page <= endPage;
      page++
    ) {

      pages.push(page);
    }

    if (current < total - 3) {

      pages.push('...');
    }

    pages.push(total);

    return pages;
  }

  // =========================================================
  // GO TO SPECIFIC PAGE
  // =========================================================

  goToPage(page: number | string): void {

    if (page === '...') {

      return;
    }

    const pageNumber = page as number;

    if (
      pageNumber < 1 ||
      pageNumber > this.totalPages
    ) {

      return;
    }

    this.currentPage = pageNumber;
    this.updatePagination();
  }

  // =========================================================
  // PREVIOUS PAGE
  // =========================================================

  previousPage(): void {

    if (this.currentPage > 1) {

      this.currentPage--;
      this.updatePagination();
    }
  }

  // =========================================================
  // NEXT PAGE
  // =========================================================

  nextPage(): void {

    if (
      this.currentPage < this.totalPages
    ) {

      this.currentPage++;
      this.updatePagination();
    }
  }

  // =========================================================
  // VIEW PROJECT DETAILS
  // =========================================================

  viewDetails(
    project: ProjectTeamDto
  ): void {

    this.selectedProject = project;
  }

  // =========================================================
  // CLOSE PROJECT DETAILS
  // =========================================================

  closeDetails(): void {

    this.selectedProject = null;
  }
}