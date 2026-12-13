export function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return "Subax wanaagsan";
  }
  if (hour >= 12 && hour < 17) {
    return "Galab wanaagsan";
  }
  if (hour >= 17 && hour < 21) {
    return "Fiid wanaagsan";
  }
  return "Habeen wanaagsan";
}
