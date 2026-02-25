export interface Student {
  id: string;
  name: string;
  descriptors: number[][];
}

export interface AttendanceRecord {
  timestamp: string;
  name: string;
  student_id: string;
}

export interface Stats {
  totalStudents: number;
  todayAttendance: number;
}
