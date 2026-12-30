export const profile = {
  name: 'Mohammed Sulaiman Ali S',
  short: 'Sulaiman',
  role: 'Aspiring Full-Stack Developer',
  tagline: 'Building Ideas Into Digital Experiences.',
  school: 'B.E. Computer Science and Engineering, Sri Krishna College of Engineering and Technology (SKCET), third year',
  about: [
    'I’m a Computer Science student who enjoys understanding how applications work, from interactive interfaces to backend logic and databases.',
    'I learn by building. Instead of stopping at theory, I explore technologies through hands-on projects, an internship and online courses.',
    'I’m currently exploring full-stack development, application development and AI-assisted coding.',
  ],
  strengths: [
    'Quick learner with a practical approach',
    'Likes experimenting with new technologies',
    'Adapts easily to new tools and environments',
    'Focused on problem solving and shipping real projects',
  ],
  github: 'https://github.com/Sulai270906',
  linkedin: 'https://www.linkedin.com/in/sulaiman27',
}

export const projects = [
  {
    id: 'travel',
    name: 'Travel Booking Portal',
    kind: 'Full-stack web app',
    summary:
      'Search flights and hotels, make reservations, manage your bookings and cancel confirmed ones, all backed by a Spring Boot API.',
    tech: ['React.js', 'Spring Boot', 'Java', 'SQL'],
    link: null,
  },
  {
    id: 'employee',
    name: 'Employee Portal',
    kind: 'Account management system',
    summary:
      'An employee management app that organizes employee information and handles account management through a structured backend.',
    tech: ['React.js', 'Spring Boot', 'Java'],
    link: null,
  },
  {
    id: 'nutrilink',
    name: 'NutriLink',
    kind: 'Nutrition platform',
    summary:
      'A nutrition-focused app that gives users nutrition information and features, supported by backend APIs and database integration.',
    tech: ['JavaScript', 'Node.js', 'Express.js', 'Prisma', 'PostgreSQL'],
    link: null,
  },
]

export const skillGroups = [
  { group: 'Programming', items: ['Java', 'C++', 'Python'] },
  { group: 'Frontend', items: ['HTML', 'CSS', 'JavaScript', 'React.js'] },
  { group: 'Backend', items: ['Spring Boot', 'Node.js', 'Express.js'] },
  { group: 'Databases and data', items: ['MySQL', 'PostgreSQL', 'SQL', 'Spring Data JPA', 'Hibernate', 'Prisma'] },
  { group: 'Tools', items: ['Git', 'GitHub', 'VS Code', 'Postman'] },
  { group: 'Concepts', items: ['OOP', 'DSA fundamentals', 'REST APIs', 'JDBC'] },
]

// Items that orbit the central tower
export const orbitSkills = [
  'Java', 'Spring Boot', 'React', 'MySQL', 'PostgreSQL', 'JavaScript',
  'Node.js', 'Python', 'C++', 'Git', 'Hibernate', 'REST',
]

export const journey = [
  {
    id: 'thiranex',
    title: 'Full-Stack Development Intern',
    org: 'Thiranex',
    text: 'Got practical exposure to software development workflows and web application development, and saw how development concepts are applied in real projects.',
  },
  {
    id: 'nptel',
    title: 'NPTEL certifications',
    org: 'NPTEL',
    text: 'Completed courses in Ethical Hacking and Natural Language Processing (NLP).',
  },
  {
    id: 'infosys',
    title: 'Infosys learning programs',
    org: 'Infosys',
    text: 'Completed Infosys learning and certification programs to keep building technical depth.',
  },
]
