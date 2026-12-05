import api from "@/lib/api";
import type { Classroom } from "../types/classroom.types";

export async function listClassrooms(): Promise<Classroom[]> {
  const response = await api.get<{ success: true; data: Classroom[] }>("/classrooms");
  return response.data.data;
}
export async function createClassroom(input: { name: string; description: string | null }): Promise<Classroom> {
  const response = await api.post<{ success: true; data: Classroom }>("/classrooms", input);
  return response.data.data;
}
export async function getClassroom(classroomId: string): Promise<Classroom> {
  const response = await api.get<{ success: true; data: Classroom }>(`/classrooms/${classroomId}`);
  return response.data.data;
}
export async function addStudentToClassroom(classroomId: string, relationshipId: string): Promise<void> {
  await api.post(`/classrooms/${classroomId}/students`, { relationshipId });
}
export async function removeStudentFromClassroom(classroomId: string, relationshipId: string): Promise<void> {
  await api.delete(`/classrooms/${classroomId}/students/${relationshipId}`);
}

export async function listStudentClassrooms(): Promise<Classroom[]> {
  const response = await api.get<{ success: true; data: Classroom[] }>("/classrooms/student");
  return response.data.data;
}
