import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentKnowledgeService } from '../../../core/services/document-knowledge.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-knowledge',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './knowledge.component.html',
  styleUrl: './knowledge.component.css'
})
export class KnowledgeComponent implements OnInit {
  activeTab: 'browse' | 'library' | 'requests' = 'browse';
  viewMode: 'grid' | 'list' = 'grid';

  // Lists
  
  allProjects: any[] = [];
  filteredProjects: any[] = [];
  requestHistory: any[] = [];
  libraryProjects: any[] = [];

  // Filtering & Sorting bound variables
  searchQuery: string = '';
  selectedDomain: string = '';
  selectedTechnology: string = '';
  selectedFaculty: string = '';
  sortBy: string = 'Newest';

  // Metric stats
  totalProjectsCount: number = 0;
  libraryProjectsCount: number = 0;
  pendingRequestsCount: number = 0;

  // Details Modal variables
  isDetailsModalOpen: boolean = false;
  selectedProject: any = null;

  // Request Modal variables
  isRequestModalOpen: boolean = false;
  targetRequestTitle: string = '';
  targetKnowledgeId: number | null = null;
  requestReason: string = '';

  // Toast variables
  showToast: boolean = false;
  toastMessage: string = '';

  constructor(private documentKnowledgeService: DocumentKnowledgeService) {}

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    const studentId = parseInt(localStorage.getItem('userId') || '3');
    
    forkJoin({
      kb: this.documentKnowledgeService.getAllKnowledgeBase(),
      requests: this.documentKnowledgeService.getRequestsByStudentId(studentId)
    }).subscribe({
      next: ({ kb, requests }) => {
        const categoryGradients: {[key: string]: string} = {
          'IoT': 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
          'AI/ML': 'linear-gradient(135deg, #8B5CF6 0%, #5B21B6 100%)',
          'Robotics': 'linear-gradient(135deg, #10B981 0%, #064E3B 100%)',
          'Web': 'linear-gradient(135deg, #EC4899 0%, #9D174D 100%)',
          'Embedded': 'linear-gradient(135deg, #F59E0B 0%, #78350F 100%)'
        };
        const categoryIcons: {[key: string]: string} = {
          'IoT': 'fa-wifi',
          'AI/ML': 'fa-brain',
          'Robotics': 'fa-robot',
          'Web': 'fa-laptop-code',
          'Embedded': 'fa-microchip'
        };
        const categoryBadges: {[key: string]: string} = {
          'IoT': '#3B82F6',
          'AI/ML': '#8B5CF6',
          'Robotics': '#10B981',
          'Web': '#EC4899',
          'Embedded': '#F59E0B'
        };

        this.allProjects = (kb || []).map((item: any) => {
          const cat = item.category || 'IoT';
          const req = (requests || []).find((r: any) => r.knowledgeId === item.knowledgeId);
          return {
            ...item,
            domain: cat,
            abstract: item.description || 'No description available.',
            bgGradient: categoryGradients[cat] || 'linear-gradient(135deg, #64748B 0%, #334155 100%)',
            icon: categoryIcons[cat] || 'fa-folder-open',
            badgeBg: categoryBadges[cat] || '#64748b',
            dept: 'CSE',
            year: item.publishedOn ? new Date(item.publishedOn).getFullYear().toString() : '2024',
            faculty: `Faculty ID: ${item.publishedBy}`,
            views: 124,
            downloads: 18,
            isRequested: !!req,
            requestStatus: req ? req.requestStatus.toLowerCase() : null,
            requestStatusLabel: req ? req.requestStatus : null
          };
        });

        this.filteredProjects = [...this.allProjects];
        this.totalProjectsCount = this.allProjects.length;

        this.requestHistory = (requests || []).map((r: any) => {
          // Resolve knowledge project details if they exist
          const project = this.allProjects.find(p => p.knowledgeId === r.knowledgeId);
          return {
            ...r,
            title: project ? project.title : `Project ID: ${r.knowledgeId}`,
            date: r.requestedOn ? new Date(r.requestedOn).toLocaleDateString() : 'N/A',
            // Normalize status to lowercase for CSS binding and capitalize for label
            status: r.requestStatus ? r.requestStatus.toLowerCase() : 'pending',
            statusLabel: r.requestStatus || 'Pending',
            faculty: r.approvedBy ? `Faculty ID: ${r.approvedBy}` : '—'
          };
        });

        this.updateMetrics();
        this.filterProjects();
      },
      error: (err) => console.error('Failed to load knowledge data:', err)
    });
  }

  setTab(tab: 'browse' | 'library' | 'requests') {
    this.activeTab = tab;
  }

  setViewMode(mode: 'grid' | 'list') {
    this.viewMode = mode;
  }

  updateMetrics() {
    // 1. Build My Library Table (Active approved reports only)
    this.libraryProjects = this.requestHistory.filter(r => r.status === 'approved');
    this.libraryProjectsCount = this.libraryProjects.length;

    // 2. Count pending requests
    this.pendingRequestsCount = this.requestHistory.filter(r => r.status === 'pending').length;
  }

  filterProjects() {
    const search = this.searchQuery.toLowerCase().trim();

    this.filteredProjects = this.allProjects.filter(p => {
      const matchSearch = search === '' || p.title.toLowerCase().includes(search) || p.description.toLowerCase().includes(search);
      const matchDomain = this.selectedDomain === '' || p.category === this.selectedDomain;
      const matchTech = this.selectedTechnology === '' || p.category === this.selectedTechnology; // Map tech to category for now
      const matchFaculty = this.selectedFaculty === '' || `Faculty ID: ${p.publishedBy}` === this.selectedFaculty;

      return matchSearch && matchDomain && matchTech && matchFaculty;
    });

    this.sortProjects();
  }

  sortProjects() {
    this.filteredProjects.sort((a, b) => {
      switch (this.sortBy) {
        case 'Newest':
          return new Date(b.publishedOn).getTime() - new Date(a.publishedOn).getTime();
        case 'Oldest':
          return new Date(a.publishedOn).getTime() - new Date(b.publishedOn).getTime();
        case 'Alphabetical':
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });
  }

  clearFilters() {
    this.searchQuery = '';
    this.selectedDomain = '';
    this.selectedTechnology = '';
    this.selectedFaculty = '';
    this.sortBy = 'Newest';
    this.filterProjects();
  }

  openDetails(p: any) {
    this.selectedProject = p;
    this.isDetailsModalOpen = true;
  }

  requestAccessFromDetails() {
    if (this.selectedProject) {
      if (this.selectedProject.isRequested) {
        this.displayToast(`You already have a ${this.selectedProject.requestStatusLabel} request.`);
        return;
      }
      const title = this.selectedProject.title;
      const knowledgeId = this.selectedProject.knowledgeId;
      this.isDetailsModalOpen = false;
      this.openRequestModal(title, knowledgeId);
    }
  }

  openRequestModal(title: string, knowledgeId: number) {
    this.targetRequestTitle = title;
    this.targetKnowledgeId = knowledgeId;
    this.requestReason = '';
    this.isRequestModalOpen = true;
  }

  submitRequestAccess() {
    if (this.requestReason.trim() === '') {
      alert("Please provide a detailed explanation of why you are requesting access.");
      return;
    }

    if (this.targetKnowledgeId === null) return;

    const studentId = parseInt(localStorage.getItem('userId') || '3');

    const payload = {
      knowledgeId: this.targetKnowledgeId,
      studentId: studentId,
      requestReason: this.requestReason
    };

    this.documentKnowledgeService.createRequest(payload).subscribe({
      next: () => {
        this.isRequestModalOpen = false;
        this.displayToast('Request submitted! Awaiting faculty approval.');
        this.loadData();
      },
      error: (err) => {
        console.error('Failed to submit request:', err);
        const errMsg = err.error?.message || 'Failed to submit request. Please try again.';
        alert(errMsg);
        this.isRequestModalOpen = false;
        this.loadData();
      }
    });
  }

  cancelRequest(r: any) {
    if (r.status !== 'pending') {
      this.displayToast('Only pending requests can be cancelled.');
      return;
    }

    if (!confirm(`Cancel ${r.title}? This cannot be undone.`)) return;

    this.documentKnowledgeService.deleteRequest(r.requestId).subscribe({
      next: () => {
        this.displayToast('Request cancelled successfully.');
        this.loadData();
      },
      error: (err) => {
        console.error('Failed to delete request:', err);
        alert('Failed to cancel request. Please try again.');
      }
    });
  }

  viewReport(title: string) {
    alert(`Opening: ${title} Final Report`);
  }

  displayToast(msg: string) {
    this.toastMessage = msg;
    this.showToast = true;
    setTimeout(() => {
      this.showToast = false;
    }, 3500);
  }
}
