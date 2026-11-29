export function elevationAt(course, position) {
  let elevation = 0;
  for (const [index, [start, grade]] of course.grades.entries()) {
    const end = course.grades[index + 1]?.[0] ?? course.length;
    elevation += Math.max(0, Math.min(end, position) - start) * grade;
  }
  return elevation;
}
