/** "Good morning, Troy": the part of the day from the hour (0-23), with the first name. */
export function greeting(hour: number, displayName: string): string {
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  const first = displayName.trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}` : `Good ${part}`;
}
