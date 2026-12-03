// folosim faker ca sa ne dea datele pt seed
require('dotenv').config();
const { faker } = require('@faker-js/faker');
const { db } = require('./src/config/firestore');

const LEVELS = ['9', '10', '11', '12'];
const LETTERS = ['A', 'B', 'C', 'D'];
const SUBJECTS = ['Mathematics', 'Computer Science', 'English', 'Physics', 'History', 'Literature'];

// valori ponderate astfel incat media fiecarui elev sa cada natural intre 7.00 si 8.00
const GRADE_POOL = [6, 7, 7, 8, 8, 8, 9, 9];

// helper care imparte automat scrierile in batch-uri de max 450 operatii (limita Firestore e 500)
function createBatchWriter() {
  let batch = db.batch();
  let count = 0;
  const commits = [];

  return {
    set(ref, data) {
      batch.set(ref, data);
      count++;
      if (count >= 450) {
        commits.push(batch.commit());
        batch = db.batch();
        count = 0;
      }
    },
    async flush() {
      if (count > 0) {
        commits.push(batch.commit());
      }
      await Promise.all(commits);
    }
  };
}

async function seed() {
  const writer = createBatchWriter();

  // 1. cream cele 16 clase (9A .. 12D)
  const classes = [];
  for (const level of LEVELS) {
    for (const letter of LETTERS) {
      const className = `${level}${letter}`;
      const ref = db.collection('classes').doc(className);

      writer.set(ref, {
        name: className,
        year: '2026/2027',
        subjects: SUBJECTS
      });

      classes.push({ id: ref.id, name: className });
    }
  }

  // 2. cream intre 10 si 15 elevi pentru fiecare clasa
  const students = [];
  let counter = 1;
  for (const cls of classes) {
    const studentsCount = faker.number.int({ min: 10, max: 15 });

    for (let i = 0; i < studentsCount; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      const fullName = `${firstName} ${lastName}`;
      const studentRef = db.collection('users').doc();

      writer.set(studentRef, {
        fullName,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${counter}@school.edu`,
        role: 'student',
        class: cls
      });

      students.push({ id: studentRef.id, fullName, class: cls });
      counter++;
    }
  }

  // 3. cream profesorul demo si cate 2 incadrari (Mathematics & Computer Science) per clasa
  const teacherRef = db.collection('users').doc('demo_teacher');
  writer.set(teacherRef, {
    fullName: 'Prof. Adrian Ionescu',
    email: 'teacher@school.edu',
    role: 'teacher'
  });

  const assignmentsByClass = {};
  for (const cls of classes) {
    assignmentsByClass[cls.id] = [];

    for (const subject of ['Mathematics', 'Computer Science']) {
      const assignmentRef = db.collection('assignments').doc();
      const assignmentData = {
        teacher: { id: teacherRef.id, fullName: 'Prof. Adrian Ionescu' },
        class: cls,
        subject,
        year: '2026/2027'
      };

      writer.set(assignmentRef, assignmentData);
      assignmentsByClass[cls.id].push({ id: assignmentRef.id, ...assignmentData });
    }
  }

  // 4. generam note randomizate pana in Modulul 3 (M1, M2, M3) cu media ~7-8 pentru toti elevii
  let totalGrades = 0;
  for (const st of students) {
    const classAssignments = assignmentsByClass[st.class.id] || [];

    for (const asg of classAssignments) {
      for (const mod of [1, 2, 3]) {
        // 1 sau 2 note pe fiecare modul (M1, M2, M3)
        const gradesInModule = faker.number.int({ min: 1, max: 2 });

        for (let g = 0; g < gradesInModule; g++) {
          const gradeRef = db.collection('grades').doc();
          writer.set(gradeRef, {
            value: faker.helpers.arrayElement(GRADE_POOL),
            module: mod,
            student: { id: st.id, fullName: st.fullName },
            assignment: {
              id: asg.id,
              className: asg.class.name,
              subject: asg.subject,
              teacherId: teacherRef.id
            },
            createdAt: new Date().toISOString()
          });
          totalGrades++;
        }
      }
    }
  }

  await writer.flush();
  console.log(
    `Seed finished: ${classes.length} classes, ${students.length} students, and ${totalGrades} grades (M1–M3, avg ~7.75) created.`
  );
}

seed().catch((err) => {
  console.error('Error while seeding database:', err);
  process.exit(1);
});
