// folosim faker ca sa ne dea datele pt seed
require('dotenv').config();
const { faker } = require('@faker-js/faker');
const { admin, db } = require('./src/config/firestore');

const LEVELS = ['9', '10', '11', '12'];
const LETTERS = ['A', 'B', 'C', 'D'];
const SUBJECTS = ['Mathematics', 'Computer Science', 'English', 'Physics', 'History', 'Literature'];

// cele 8 clase asignate profesorului Eduard Covrig
const TEACHER_CLASSES = ['9A', '9B', '9C', '9D', '10A', '10B', '10C', '10D'];
const TEACHER_SUBJECTS = ['Mathematics', 'Computer Science'];

// valori ponderate astfel incat media fiecarui elev sa cada natural intre 7.00 si 8.00
const GRADE_POOL = [6, 7, 7, 8, 8, 8, 9, 9];

// parola pentru conturile de test create in Firebase Authentication
const DEFAULT_PASSWORD = process.env.SEED_PASSWORD || '123456';

// helper care imparte automat scrierile/stergerile in batch-uri de max 450 operatii (limita Firestore e 500)
function createBatchWriter() {
  let batch = db.batch();
  let count = 0;
  const commits = [];

  function track() {
    count++;
    if (count >= 450) {
      commits.push(batch.commit());
      batch = db.batch();
      count = 0;
    }
  }

  return {
    set(ref, data) {
      batch.set(ref, data);
      track();
    },
    delete(ref) {
      batch.delete(ref);
      track();
    },
    async flush() {
      if (count > 0) {
        commits.push(batch.commit());
      }
      await Promise.all(commits);
    }
  };
}

// sterge toate documentele dintr-o lista de colectii Firestore
async function clearCollections(collectionNames) {
  const writer = createBatchWriter();
  let deletedCount = 0;

  for (const name of collectionNames) {
    const snapshot = await db.collection(name).get();
    snapshot.docs.forEach((doc) => {
      writer.delete(doc.ref);
      deletedCount++;
    });
  }

  await writer.flush();
  console.log(`Cleared ${deletedCount} old documents from Firestore.`);
}

// creeaza sau actualizeaza un user in Firebase Authentication si ii intoarce UID-ul
async function ensureAuthUser({ email, password, displayName }) {
  try {
    const existing = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(existing.uid, { password, displayName });
    return existing.uid;
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      const created = await admin.auth().createUser({ email, password, displayName });
      return created.uid;
    }
    throw err;
  }
}

async function seed() {
  // 0. stergem datele vechi din Firestore ca sa ramana doar setul curat
  await clearCollections(['grades', 'assignments', 'users', 'classes']);

  // 1. cream/actualizam conturile reale in Firebase Auth pentru profesor si elev
  const teacherEmail = 'eduardcovrigteacher@gmail.com';
  const teacherName = 'Eduard Covrig Profesor';
  const teacherUid = await ensureAuthUser({
    email: teacherEmail,
    password: DEFAULT_PASSWORD,
    displayName: teacherName
  });

  const studentEmail = 'eduardcovrigstudent@gmail.com';
  const studentName = 'Eduard Covrig Elev';
  const studentUid = await ensureAuthUser({
    email: studentEmail,
    password: DEFAULT_PASSWORD,
    displayName: studentName
  });

  const writer = createBatchWriter();

  // 2. cream cele 16 clase (9A .. 12D)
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

  // 3. salvam profilul profesorului in Firestore (legat de UID-ul din Firebase Auth)
  const teacherRef = db.collection('users').doc(teacherUid);
  writer.set(teacherRef, {
    fullName: teacherName,
    email: teacherEmail,
    role: 'teacher'
  });

  // 4. salvam profilul elevului Eduard Covrig Elev in clasa 9A (clasa asignata profesorului)
  const students = [];
  const studentClass = { id: '9A', name: '9A' };
  const mainStudentRef = db.collection('users').doc(studentUid);
  writer.set(mainStudentRef, {
    fullName: studentName,
    email: studentEmail,
    role: 'student',
    class: studentClass
  });
  students.push({ id: studentUid, fullName: studentName, class: studentClass });

  // 5. cream intre 10 si 15 elevi randomizati pentru fiecare dintre cele 16 clase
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

  // 6. cream incadrarile profesorului Eduard Covrig pe cele 8 clase (Mathematics & Computer Science)
  const assignmentsByClass = {};
  for (const className of TEACHER_CLASSES) {
    const cls = { id: className, name: className };
    assignmentsByClass[className] = [];

    for (const subject of TEACHER_SUBJECTS) {
      const assignmentRef = db.collection('assignments').doc();
      const assignmentData = {
        teacher: { id: teacherUid, fullName: teacherName },
        class: cls,
        subject,
        year: '2026/2027'
      };

      writer.set(assignmentRef, assignmentData);
      assignmentsByClass[className].push({ id: assignmentRef.id, ...assignmentData });
    }
  }

  // 7. generam note pana in Modulul 3 (M1, M2, M3) cu media ~7-8 pentru toti elevii din cele 8 clase
  let totalGrades = 0;
  for (const st of students) {
    const classAssignments = assignmentsByClass[st.class.id] || [];

    for (const asg of classAssignments) {
      for (const mod of [1, 2, 3]) {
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
              teacherId: teacherUid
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
    `Seed finished: ${classes.length} classes, ${students.length} students, ${TEACHER_CLASSES.length * TEACHER_SUBJECTS.length} assignments, and ${totalGrades} grades created.`
  );
  console.log(`Teacher login -> ${teacherEmail} / ${DEFAULT_PASSWORD}`);
  console.log(`Student login -> ${studentEmail} / ${DEFAULT_PASSWORD} (Class 9A)`);
}

seed().catch((err) => {
  console.error('Error while seeding database:', err);
  process.exit(1);
});
