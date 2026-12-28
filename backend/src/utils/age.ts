export function calculateAge(dob: Date, referenceDate = new Date()): number {
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  const dayDiff = referenceDate.getUTCDate() - dob.getUTCDate();
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age--;
  }
  return age;
}

export function isAdult(dob: Date, minimumAge = 18): boolean {
  if (Number.isNaN(dob.getTime())) return false;
  return calculateAge(dob) >= minimumAge;
}
