export interface EnquiryRequest {
  userId: number;
  projectId?: number;
  facultyId?: number;
  userComment: string;
}

export interface EnquiryResponse {
  enquiryId: number;
  userId: number;
  projectId?: number;
  projectName?: string;
  facultyId?: number;
  userComment: string;
  facultyComment: string | null;
  enquiryStatus: string;
  createdAt: string;
  repliedAt: string | null;
}

export interface FacultyReplyRequest {
  enquiryId: number;
  facultyComment: string;
}