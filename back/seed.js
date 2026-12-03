// folosim faker ca sa ne dea datele pt seed
require('dotenv').config();
const { faker } = require('@faker-js/faker');
const { db } = require('./src/config/firestore');

const LEVELS = ['9', '10', '11', '12'];
const LETTERS = ['A', 'B', 'C', 'D'];
const SUBJECTS = ['Mathematics', 'Computer Science', 'English', 'Physics', 'History', 'Literature'];

async function seed() {
  // folosim batch ca sa trimitem toate scrierile dintr-o singura bucata (max 500 operatii/batch)
  const batch = db.batch();

  // 1. cream mai intai cele 16 clase (9A .. 12D)
  const classes = [];
  for (const level of LEVELS) {
    for (const letter of LETTERS) {
      const className = `${level}${letter}`;
      const ref = db.collection('classes').doc(className);

      batch.set(ref, {
        name: className,
        year: '2026/2027',
        subjects: SUBJECTS
      });

      classes.push({ id: ref.id, name: className });
    }
  }

  // 2. cream intre 10 si 15 elevi pentru FIECARE clasa
  const students = [];
  let counter = 1;
  for (const cls of classes) {
    const studentsCount = faker.number.int({ min: 10, max: 15 });

    for (let i = 0; i < studentsCount; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      const fullName = `${firstName} ${lastName}`;
      const studentRef = db.collection('users').doc();

      batch.set(studentRef, {
        fullName,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${counter}@school.edu`,
        role: 'student',
        class: cls // copie denormalizata: { id, name }
      });

      students.push({ id: studentRef.id, fullName, class: cls });
      counter++;
    }
  }

  // 3. cream un profesor demo si o incadrare (assignment) ca exemplu de relatii
  const teacherRef = db.collection('users').doc('demo_teacher');
  batch.set(teacherRef, {
    fullName: 'Prof. Adrian Ionescu',
    email: 'teacher@school.edu',
    role: 'teacher'
  });

  const assignmentRef = db.collection('assignments').doc();
  batch.set(assignmentRef, {
    teacher: { id: teacherRef.id, fullName: 'Prof. Adrian Ionescu' },
    class: { id: '9A', name: '9A' },
    subject: 'Mathematics',
    year: '2026/2027'
  });

  // 4. le punem elevilor din 9A cate 2 note pe module diferite ca sa testam usor sortarea
  const studentsIn9A = students.filter((s) => s.class.id === '9A');
  for (const st of studentsIn9A) {
    for (const mod of [1, 2]) {
      const gradeRef = db.collection('grades').doc();
      batch.set(gradeRef, {
        value: faker.number.int({ min: 5, max: 10 }),
        module: mod,
        student: { id: st.id, fullName: st.fullName },
        assignment: {
          id: assignmentRef.id,
          className: '9A',
          subject: 'Mathematics',
          teacherId: teacherRef.id
        },
        createdAt: new Date().toISOString()
      });
    }
  }

  await batch.commit();
  console.log(`Seed finished: ${classes.length} classes and ${students.length} students created.`);
}

seed().catch((err) => {
  console.error('Error while seeding database:', err);
  process.exit(1);
});
