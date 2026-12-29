export const palettes = ['Professional Teal', 'Modern Blue', 'Elegant Violet', 'Clean Light'];
export const hints: Record<string, string[]> = {
  issuers: ['Microsoft', 'Google', 'Amazon Web Services', 'Coursera', 'Cisco'],
  subjects: ['Computer Science', 'Commerce', 'Mechanical Engineering', 'Electronics', 'Finance', 'Marketing'],
  address: [
    'Hyderabad',
    'Bengaluru',
    'Chennai',
    'Mumbai',
    'Pune',
    'Delhi',
    'Kolkata',
    'Remote',
    'Hyderabad, Telangana, India',
    'Pune, Maharashtra, India',
    'Bengaluru, Karnataka, India',
    'Chennai, Tamil Nadu, India',
  ],
  targetRole: [
    'Java Developer',
    'Frontend Developer',
    'Software Engineer',
    'Data Analyst',
    'Project Manager',
    'Accountant',
    'Designer',
    'Marketing Specialist',
  ],
  institutionName: [
    'Osmania University',
    'Delhi University',
    'Anna University',
    'University of Mumbai',
    'JNTU Hyderabad',
  ],
  department: ['B.Tech', 'B.E.', 'B.Sc.', 'B.Com', 'BCA', 'MCA', 'M.Tech', 'MBA', 'M.Sc.'],
  qualificationEndYear: Array.from({ length: 75 }, (_, i) => String(new Date().getFullYear() + 6 - i)),
  collegeProjectName: [
    'Inventory Management System',
    'Sales Dashboard',
    'Portfolio Website',
    'Booking Platform',
  ],
  collegeProjectSkills: ['Java, Spring Boot, MySQL', 'Angular, TypeScript', 'Python, SQL', 'Excel, Power BI'],
  courseName: ['AWS Certified Cloud Practitioner', 'Google Data Analytics', 'Microsoft Azure Fundamentals'],
  languagesKnown: ['English', 'Hindi', 'Telugu', 'Tamil', 'Marathi', 'French', 'Spanish', 'German'],
  professional: ['Communication', 'Leadership', 'Teamwork', 'Problem solving', 'Time management'],
};
hints['role'] = hints['targetRole'];
export function technical(role: string) {
  if (/data|account/i.test(role)) return ['Excel', 'SQL', 'Power BI', 'Python', 'Tableau'];
  if (/front|design/i.test(role)) return ['Figma', 'HTML', 'CSS', 'TypeScript', 'Angular', 'React'];
  if (/manager|marketing/i.test(role)) return ['Analytics', 'Jira', 'Excel', 'SEO', 'Scrum'];
  return ['Java', 'Spring Boot', 'SQL', 'Python', 'JavaScript', 'Git', 'AWS'];
}
