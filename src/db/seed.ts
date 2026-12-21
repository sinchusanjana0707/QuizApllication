import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  options,
  questions,
  quizHistory,
  quizzes,
  results,
  subjects,
  users,
} from './schema.ts';

type SeedQuestion = {
  prompt: string;
  marks: number;
  explanation: string;
  options: [string, string, string, string];
  correctIndex: number;
};

type SeedQuiz = {
  subjectCode: string;
  subjectName: string;
  subjectDescription: string;
  accent: 'blue' | 'indigo' | 'violet';
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  durationMinutes: number;
  passPercentage: number;
  questions: SeedQuestion[];
};

const SEED_DATA: SeedQuiz[] = [
  {
    subjectCode: 'BCS401',
    subjectName: 'Java',
    subjectDescription: 'Object-oriented design, JVM internals, collections, exception handling, and multithreading.',
    accent: 'blue',
    title: 'Core Java & OOP Fundamentals',
    description: 'Assess your grasp of inheritance, polymorphism, memory model, collections, and exception hierarchies in Java 21.',
    difficulty: 'Intermediate',
    durationMinutes: 10,
    passPercentage: 40,
    questions: [
      {
        prompt: 'Which component of the Java platform is responsible for executing bytecode?',
        marks: 2,
        explanation: 'The Java Virtual Machine (JVM) loads, verifies, and executes compiled Java bytecode.',
        options: ['JDK Compiler', 'Java Virtual Machine (JVM)', 'JavaDoc Generator', 'Maven Resolver'],
        correctIndex: 1,
      },
      {
        prompt: 'Which keyword prevents a Java class from being subclassed?',
        marks: 2,
        explanation: 'Declaring a class as final stops other classes from extending it.',
        options: ['static', 'abstract', 'final', 'private'],
        correctIndex: 2,
      },
      {
        prompt: 'Which collection class guarantees insertion order and allows duplicate elements?',
        marks: 2,
        explanation: 'ArrayList implements List, preserving insertion order and permitting duplicates.',
        options: ['HashSet', 'TreeSet', 'ArrayList', 'HashMap'],
        correctIndex: 2,
      },
      {
        prompt: 'In Java, what happens when a method throws a checked exception?',
        marks: 2,
        explanation: 'Checked exceptions must be caught in a try-catch block or declared with throws.',
        options: [
          'It is ignored at compile time',
          'It must be handled with try-catch or declared using throws',
          'It automatically terminates the JVM',
          'It converts into a RuntimeException',
        ],
        correctIndex: 1,
      },
      {
        prompt: 'Which interface must be implemented for a class to be used in a try-with-resources statement?',
        marks: 2,
        explanation: 'AutoCloseable provides the close() method invoked automatically at the end of try-with-resources.',
        options: ['Serializable', 'Comparable', 'AutoCloseable', 'Cloneable'],
        correctIndex: 2,
      },
    ],
  },
  {
    subjectCode: 'BCS402',
    subjectName: 'Python',
    subjectDescription: 'Data structures, functions, generators, comprehensions, modules, and object-oriented Python.',
    accent: 'indigo',
    title: 'Python Data Structures & Scripting',
    description: 'Evaluate fluency with mutable vs immutable types, list comprehensions, iterators, and scoping rules.',
    difficulty: 'Beginner',
    durationMinutes: 10,
    passPercentage: 40,
    questions: [
      {
        prompt: 'Which of the following Python data types is immutable?',
        marks: 2,
        explanation: 'Tuples cannot be modified after creation, unlike lists, sets, or dictionaries.',
        options: ['list', 'dict', 'tuple', 'set'],
        correctIndex: 2,
      },
      {
        prompt: 'What is the output of len({1, 2, 2, 3, 3, 3}) in Python?',
        marks: 2,
        explanation: 'Sets store only unique elements, so {1, 2, 3} has length 3.',
        options: ['6', '3', '2', 'TypeError'],
        correctIndex: 1,
      },
      {
        prompt: 'Which keyword turns a Python function into a lazy generator?',
        marks: 2,
        explanation: 'Using yield suspends function state and produces values one at a time on demand.',
        options: ['return', 'async', 'yield', 'pass'],
        correctIndex: 2,
      },
      {
        prompt: 'What is the time complexity of looking up a key in a Python dictionary on average?',
        marks: 2,
        explanation: 'Python dictionaries use hash tables, giving O(1) average-case key lookup.',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctIndex: 0,
      },
      {
        prompt: 'Which built-in statement handles deterministic cleanup such as closing files?',
        marks: 2,
        explanation: 'The with statement invokes context manager __enter__ and __exit__ hooks reliably.',
        options: ['using', 'with', 'defer', 'lock'],
        correctIndex: 1,
      },
    ],
  },
  {
    subjectCode: 'BCS301',
    subjectName: 'C',
    subjectDescription: 'Pointers, dynamic memory allocation, structs, bitwise operators, and low-level compilation.',
    accent: 'violet',
    title: 'C Programming & Memory Management',
    description: 'Test pointer arithmetic, stack vs heap allocation, storage classes, and preprocessor behavior.',
    difficulty: 'Intermediate',
    durationMinutes: 10,
    passPercentage: 40,
    questions: [
      {
        prompt: 'Which library function allocates memory on the heap and initializes all bytes to zero?',
        marks: 2,
        explanation: 'calloc() allocates contiguous array memory and zero-initializes every byte.',
        options: ['malloc()', 'calloc()', 'realloc()', 'alloca()'],
        correctIndex: 1,
      },
      {
        prompt: 'What does the static storage class specifier do to a local variable inside a C function?',
        marks: 2,
        explanation: 'A static local variable retains its value across multiple calls to the function.',
        options: [
          'Makes it visible to all source files',
          'Stores it inside a CPU register',
          'Preserves its value between function calls',
          'Prevents modification inside the function',
        ],
        correctIndex: 2,
      },
      {
        prompt: 'What is a dangling pointer in C?',
        marks: 2,
        explanation: 'A dangling pointer references memory that has already been freed or gone out of scope.',
        options: [
          'A pointer explicitly initialized to NULL',
          'A pointer referencing freed or invalid memory',
          'A pointer to a constant integer',
          'A void pointer without a type cast',
        ],
        correctIndex: 1,
      },
      {
        prompt: 'Which operator gives the memory address of a variable in C?',
        marks: 2,
        explanation: 'The unary ampersand (&) operator returns the address of its operand.',
        options: ['*', '&', '->', '::'],
        correctIndex: 1,
      },
      {
        prompt: 'What is the size of a char in C according to the ISO C standard?',
        marks: 2,
        explanation: 'sizeof(char) is guaranteed by the C standard to be 1 byte.',
        options: ['1 byte', '2 bytes', '4 bytes', 'Depends on OS'],
        correctIndex: 0,
      },
    ],
  },
  {
    subjectCode: 'BCS403',
    subjectName: 'DBMS',
    subjectDescription: 'Relational algebra, SQL joins, normalization, indexing, ACID transactions, and concurrency.',
    accent: 'blue',
    title: 'Database Systems & SQL Mastery',
    description: 'Cover normalization forms, transaction isolation, primary/foreign keys, and query optimization.',
    difficulty: 'Intermediate',
    durationMinutes: 12,
    passPercentage: 40,
    questions: [
      {
        prompt: 'Which normal form eliminates transitive functional dependencies?',
        marks: 2,
        explanation: 'Third Normal Form (3NF) removes transitive dependencies of non-prime attributes on candidate keys.',
        options: ['1NF', '2NF', '3NF', 'Unnormalized'],
        correctIndex: 2,
      },
      {
        prompt: 'Which ACID property guarantees that a transaction executes completely or not at all?',
        marks: 2,
        explanation: 'Atomicity treats a transaction as a single indivisible unit of work.',
        options: ['Consistency', 'Isolation', 'Atomicity', 'Durability'],
        correctIndex: 2,
      },
      {
        prompt: 'Which SQL clause filters grouped aggregate results after GROUP BY?',
        marks: 2,
        explanation: 'WHERE filters rows before grouping, whereas HAVING filters groups after aggregation.',
        options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
        correctIndex: 1,
      },
      {
        prompt: 'What data structure is most commonly used for standard relational database indexes?',
        marks: 2,
        explanation: 'B+ Trees keep data sorted, balanced, and optimize both exact and range queries on disk.',
        options: ['Stack', 'B+ Tree', 'Circular Queue', 'Adjacency Matrix'],
        correctIndex: 1,
      },
      {
        prompt: 'Which join returns all rows from the left table and matching rows from the right table?',
        marks: 2,
        explanation: 'LEFT OUTER JOIN keeps every row from the left table, filling unmatched right columns with NULL.',
        options: ['INNER JOIN', 'LEFT OUTER JOIN', 'CROSS JOIN', 'RIGHT OUTER JOIN'],
        correctIndex: 1,
      },
    ],
  },
  {
    subjectCode: 'BCS502',
    subjectName: 'Computer Networks',
    subjectDescription: 'OSI layers, TCP/UDP transport, IP subnetting, routing algorithms, DNS, and HTTP/TLS.',
    accent: 'indigo',
    title: 'Computer Networks & Protocols',
    description: 'Check understanding of packet switching, transport reliability, subnet masks, and application protocols.',
    difficulty: 'Advanced',
    durationMinutes: 12,
    passPercentage: 40,
    questions: [
      {
        prompt: 'Which OSI layer is responsible for logical addressing and routing packets between networks?',
        marks: 2,
        explanation: 'The Network layer (Layer 3) handles IP addressing and packet routing.',
        options: ['Data Link Layer', 'Network Layer', 'Transport Layer', 'Session Layer'],
        correctIndex: 1,
      },
      {
        prompt: 'Which protocol uses a three-way handshake to establish a reliable connection?',
        marks: 2,
        explanation: 'TCP uses SYN, SYN-ACK, and ACK messages to set up a connection-oriented stream.',
        options: ['UDP', 'ICMP', 'TCP', 'ARP'],
        correctIndex: 2,
      },
      {
        prompt: 'How many usable host IPv4 addresses are available in a /24 subnet?',
        marks: 2,
        explanation: 'A /24 subnet has 256 addresses total; subtracting network and broadcast yields 254 usable hosts.',
        options: ['256', '254', '252', '128'],
        correctIndex: 1,
      },
      {
        prompt: 'Which default TCP port is used by HTTPS?',
        marks: 2,
        explanation: 'HTTPS runs HTTP over TLS on TCP port 443.',
        options: ['80', '22', '443', '8080'],
        correctIndex: 2,
      },
      {
        prompt: 'Which DNS record maps a domain name to an IPv4 address?',
        marks: 2,
        explanation: 'An A record maps a hostname to a 32-bit IPv4 address; AAAA maps to IPv6.',
        options: ['MX', 'CNAME', 'A', 'TXT'],
        correctIndex: 2,
      },
    ],
  },
  {
    subjectCode: 'BMAT201',
    subjectName: 'Mathematics',
    subjectDescription: 'Discrete structures, linear algebra, probability, calculus, and graph theory for engineers.',
    accent: 'violet',
    title: 'Engineering Mathematics & Discrete Logic',
    description: 'Assess matrix algebra, combinatorics, probability distributions, and propositional logic.',
    difficulty: 'Intermediate',
    durationMinutes: 15,
    passPercentage: 40,
    questions: [
      {
        prompt: 'If A is a square matrix with det(A) = 0, which statement is true?',
        marks: 2,
        explanation: 'A matrix with zero determinant is singular and therefore does not have an inverse.',
        options: [
          'A is invertible',
          'A is singular and non-invertible',
          'All eigenvalues of A are positive',
          'A must be the identity matrix',
        ],
        correctIndex: 1,
      },
      {
        prompt: 'How many edges does a complete graph K5 with 5 vertices contain?',
        marks: 2,
        explanation: 'A complete graph Kn has n(n - 1)/2 edges: 5 × 4 / 2 = 10 edges.',
        options: ['8', '10', '12', '20'],
        correctIndex: 1,
      },
      {
        prompt: 'What is the logical equivalent of ¬(P ∧ Q) by De Morgan’s Law?',
        marks: 2,
        explanation: 'Negating a conjunction yields the disjunction of the negated statements: ¬P ∨ ¬Q.',
        options: ['¬P ∧ ¬Q', '¬P ∨ ¬Q', 'P ∨ ¬Q', 'P → Q'],
        correctIndex: 1,
      },
      {
        prompt: 'If two fair coins are tossed together, what is the probability of getting at least one head?',
        marks: 2,
        explanation: 'The sample space is {HH, HT, TH, TT}; three of four outcomes include at least one head.',
        options: ['1/4', '1/2', '3/4', '1'],
        correctIndex: 2,
      },
      {
        prompt: 'What is the derivative of f(x) = 3x² + 5x − 7 with respect to x?',
        marks: 2,
        explanation: 'Applying the power rule gives f′(x) = 6x + 5.',
        options: ['3x + 5', '6x + 5', '6x − 7', 'x³ + 5'],
        correctIndex: 1,
      },
    ],
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

async function ensureTablesExist(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" serial PRIMARY KEY NOT NULL,
      "uid" text NOT NULL UNIQUE,
      "email" text NOT NULL UNIQUE,
      "full_name" text NOT NULL,
      "password_hash" text,
      "role" text DEFAULT 'student' NOT NULL,
      "usn" text,
      "department" text DEFAULT 'Computer Science & Engineering' NOT NULL,
      "semester" integer,
      "is_sample" boolean DEFAULT false NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "user_sessions" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "token_hash" text NOT NULL UNIQUE,
      "expires_at" timestamp NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "subjects" (
      "id" serial PRIMARY KEY NOT NULL,
      "name" text NOT NULL UNIQUE,
      "code" text NOT NULL UNIQUE,
      "description" text NOT NULL,
      "accent" text DEFAULT 'blue' NOT NULL,
      "created_by" integer REFERENCES "users"("id") ON DELETE set null,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "quizzes" (
      "id" serial PRIMARY KEY NOT NULL,
      "subject_id" integer NOT NULL REFERENCES "subjects"("id") ON DELETE cascade,
      "title" text NOT NULL,
      "description" text NOT NULL,
      "difficulty" text DEFAULT 'Intermediate' NOT NULL,
      "duration_minutes" integer DEFAULT 10 NOT NULL,
      "total_marks" integer DEFAULT 10 NOT NULL,
      "pass_percentage" integer DEFAULT 40 NOT NULL,
      "is_published" boolean DEFAULT true NOT NULL,
      "created_by" integer REFERENCES "users"("id") ON DELETE set null,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "questions" (
      "id" serial PRIMARY KEY NOT NULL,
      "quiz_id" integer NOT NULL REFERENCES "quizzes"("id") ON DELETE cascade,
      "prompt" text NOT NULL,
      "marks" integer DEFAULT 2 NOT NULL,
      "explanation" text,
      "order_index" integer DEFAULT 0 NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "options" (
      "id" serial PRIMARY KEY NOT NULL,
      "question_id" integer NOT NULL REFERENCES "questions"("id") ON DELETE cascade,
      "label" text NOT NULL,
      "text" text NOT NULL,
      "is_correct" boolean DEFAULT false NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "results" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "quiz_id" integer NOT NULL REFERENCES "quizzes"("id") ON DELETE cascade,
      "score" integer NOT NULL,
      "total_marks" integer NOT NULL,
      "percentage" double precision NOT NULL,
      "correct_count" integer NOT NULL,
      "wrong_count" integer NOT NULL,
      "unanswered_count" integer NOT NULL,
      "time_taken_seconds" integer NOT NULL,
      "auto_submitted" boolean DEFAULT false NOT NULL,
      "passed" boolean DEFAULT false NOT NULL,
      "submitted_at" timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "quiz_history" (
      "id" serial PRIMARY KEY NOT NULL,
      "result_id" integer NOT NULL REFERENCES "results"("id") ON DELETE cascade,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "quiz_id" integer NOT NULL REFERENCES "quizzes"("id") ON DELETE cascade,
      "question_id" integer NOT NULL REFERENCES "questions"("id") ON DELETE cascade,
      "selected_option_id" integer REFERENCES "options"("id") ON DELETE set null,
      "correct_option_id" integer REFERENCES "options"("id") ON DELETE set null,
      "is_correct" boolean DEFAULT false NOT NULL,
      "marks_awarded" integer DEFAULT 0 NOT NULL
    );
  `);
}

async function runSeed(): Promise<void> {
  let subjectCount = 0;
  try {
    const existingSubjects = await db.select({ count: sql<number>`count(*)::int` }).from(subjects);
    subjectCount = existingSubjects[0]?.count ?? 0;
  } catch (error: unknown) {
    const pgCode =
      (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '42P01') {
      await ensureTablesExist();
      subjectCount = 0;
    } else {
      throw error;
    }
  }
  if (subjectCount > 0) {
    return;
  }

  console.log('Seeding Quiz Master database with initial AMC Engineering College curriculum...');

  // Seed subjects, quizzes, questions, options
  const createdQuizzes: Array<{ id: number; totalMarks: number; questionIds: Array<{ id: number; marks: number; correctOptionId: number; wrongOptionId: number }> }> = [];

  for (const item of SEED_DATA) {
    const [subject] = await db
      .insert(subjects)
      .values({
        name: item.subjectName,
        code: item.subjectCode,
        description: item.subjectDescription,
        accent: item.accent,
      })
      .onConflictDoNothing()
      .returning();

    const resolvedSubject =
      subject ??
      (await db.select().from(subjects).where(eq(subjects.code, item.subjectCode)).limit(1))[0];

    const totalMarks = item.questions.reduce((acc, q) => acc + q.marks, 0);

    const [quiz] = await db
      .insert(quizzes)
      .values({
        subjectId: resolvedSubject.id,
        title: item.title,
        description: item.description,
        difficulty: item.difficulty,
        durationMinutes: item.durationMinutes,
        totalMarks,
        passPercentage: item.passPercentage,
        isPublished: true,
      })
      .returning();

    const qSummary: Array<{ id: number; marks: number; correctOptionId: number; wrongOptionId: number }> = [];

    for (let qi = 0; qi < item.questions.length; qi++) {
      const q = item.questions[qi];
      const [insertedQ] = await db
        .insert(questions)
        .values({
          quizId: quiz.id,
          prompt: q.prompt,
          marks: q.marks,
          explanation: q.explanation,
          orderIndex: qi,
        })
        .returning();

      const labels: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
      let correctOptionId = 0;
      let wrongOptionId = 0;

      for (let oi = 0; oi < q.options.length; oi++) {
        const isCorrect = oi === q.correctIndex;
        const [opt] = await db
          .insert(options)
          .values({
            questionId: insertedQ.id,
            label: labels[oi],
            text: q.options[oi],
            isCorrect,
          })
          .returning();
        if (isCorrect) correctOptionId = opt.id;
        else if (!wrongOptionId) wrongOptionId = opt.id;
      }

      qSummary.push({ id: insertedQ.id, marks: q.marks, correctOptionId, wrongOptionId });
    }

    createdQuizzes.push({ id: quiz.id, totalMarks, questionIds: qSummary });
  }

  // Seed 3 non-loginable sample student profiles (isSample=true, no passwordHash)
  // so the leaderboard and teacher analytics reports reflect real DB joins right away.
  const sampleStudents = [
    {
      uid: 'sample:1am22cs041',
      email: 'ananya.rao@amcec-sample.edu',
      fullName: 'Ananya Rao',
      usn: '1AM22CS041',
      department: 'Computer Science & Engineering',
      semester: 5,
      pattern: [5, 5, 4, 5],
    },
    {
      uid: 'sample:1am22cs018',
      email: 'rohan.kulkarni@amcec-sample.edu',
      fullName: 'Rohan Kulkarni',
      usn: '1AM22CS018',
      department: 'Computer Science & Engineering',
      semester: 5,
      pattern: [4, 4, 5, 4],
    },
    {
      uid: 'sample:1am22is029',
      email: 'meera.nair@amcec-sample.edu',
      fullName: 'Meera Nair',
      usn: '1AM22IS029',
      department: 'Information Science & Engineering',
      semester: 4,
      pattern: [4, 5, 3, 4],
    },
  ];

  for (const s of sampleStudents) {
    const [student] = await db
      .insert(users)
      .values({
        uid: s.uid,
        email: s.email,
        fullName: s.fullName,
        role: 'student',
        usn: s.usn,
        department: s.department,
        semester: s.semester,
        isSample: true,
      })
      .onConflictDoNothing()
      .returning();

    if (!student) continue;

    for (let idx = 0; idx < Math.min(s.pattern.length, createdQuizzes.length); idx++) {
      const targetQuiz = createdQuizzes[idx];
      const correctDesired = Math.min(s.pattern[idx], targetQuiz.questionIds.length);
      let score = 0;
      let correctCount = 0;
      let wrongCount = 0;

      const historyEntries = targetQuiz.questionIds.map((q, qi) => {
        const isCorrect = qi < correctDesired;
        if (isCorrect) {
          score += q.marks;
          correctCount++;
        } else {
          wrongCount++;
        }
        return {
          questionId: q.id,
          selectedOptionId: isCorrect ? q.correctOptionId : q.wrongOptionId,
          correctOptionId: q.correctOptionId,
          isCorrect,
          marksAwarded: isCorrect ? q.marks : 0,
        };
      });

      const percentage = Number(((score / targetQuiz.totalMarks) * 100).toFixed(1));
      const submittedAt = new Date(Date.now() - (sampleStudents.length * 2 + idx) * 24 * 60 * 60 * 1000);

      const [resRow] = await db
        .insert(results)
        .values({
          userId: student.id,
          quizId: targetQuiz.id,
          score,
          totalMarks: targetQuiz.totalMarks,
          percentage,
          correctCount,
          wrongCount,
          unansweredCount: 0,
          timeTakenSeconds: 240 + idx * 45 + correctDesired * 12,
          autoSubmitted: false,
          passed: percentage >= 40,
          submittedAt,
        })
        .returning();

      for (const h of historyEntries) {
        await db.insert(quizHistory).values({
          resultId: resRow.id,
          userId: student.id,
          quizId: targetQuiz.id,
          questionId: h.questionId,
          selectedOptionId: h.selectedOptionId,
          correctOptionId: h.correctOptionId,
          isCorrect: h.isCorrect,
          marksAwarded: h.marksAwarded,
        });
      }
    }
  }

  console.log('Seed completed successfully.');
}
