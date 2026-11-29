export function gradeAt(course, position) {
  for (let index = course.grades.length - 1; index >= 0; index--) {
    const [start, grade] = course.grades[index];
    if (position >= start) return grade;
  }
  return course.grades[0][1];
}
