export interface ClassroomStudent {
  relationshipId: string;
  studentId: string;
  name: string;
  username: string | null;
  email: string | null;
  joinedAt: string;
}
export interface Classroom {
  id: string;
  teacherId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  students: ClassroomStudent[];
}
interface ClassroomResponse { success: true; data: Classroom; }
interface ClassroomsResponse { success: true; data: Classroom[]; }
