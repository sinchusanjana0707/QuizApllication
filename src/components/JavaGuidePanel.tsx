import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const MYSQL_SCHEMA_SQL = `CREATE DATABASE IF NOT EXISTS quizmaster
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE quizmaster;

CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('STUDENT', 'TEACHER') NOT NULL DEFAULT 'STUDENT',
  usn VARCHAR(40),
  department VARCHAR(100) NOT NULL DEFAULT 'Computer Science & Engineering',
  semester INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subjects (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  code VARCHAR(20) NOT NULL UNIQUE,
  description VARCHAR(300) NOT NULL,
  created_by BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_subjects_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE quizzes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  subject_id BIGINT NOT NULL,
  title VARCHAR(140) NOT NULL,
  description VARCHAR(400) NOT NULL,
  difficulty ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Intermediate',
  duration_minutes INT NOT NULL DEFAULT 10,
  total_marks INT NOT NULL DEFAULT 0,
  pass_percentage INT NOT NULL DEFAULT 40,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_quizzes_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_quizzes_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE questions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  quiz_id BIGINT NOT NULL,
  prompt TEXT NOT NULL,
  marks INT NOT NULL DEFAULT 2,
  explanation VARCHAR(600),
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_questions_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

CREATE TABLE options (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  question_id BIGINT NOT NULL,
  label CHAR(1) NOT NULL,
  option_text VARCHAR(300) NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_options_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

CREATE TABLE results (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  quiz_id BIGINT NOT NULL,
  score INT NOT NULL,
  total_marks INT NOT NULL,
  percentage DOUBLE NOT NULL,
  correct_count INT NOT NULL,
  wrong_count INT NOT NULL,
  unanswered_count INT NOT NULL,
  time_taken_seconds INT NOT NULL,
  auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_results_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_results_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

CREATE TABLE quiz_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  result_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  quiz_id BIGINT NOT NULL,
  question_id BIGINT NOT NULL,
  selected_option_id BIGINT,
  correct_option_id BIGINT,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  marks_awarded INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_history_result FOREIGN KEY (result_id) REFERENCES results(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_selected FOREIGN KEY (selected_option_id) REFERENCES options(id) ON DELETE SET NULL,
  CONSTRAINT fk_history_correct FOREIGN KEY (correct_option_id) REFERENCES options(id) ON DELETE SET NULL
);`;

const SPRING_PROPS = `spring.application.name=quizmaster
spring.datasource.url=jdbc:mysql://localhost:3306/quizmaster?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
spring.datasource.username=root
spring.datasource.password=\${MYSQL_PASSWORD}
spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false
spring.thymeleaf.cache=false
server.port=8080`;

export function JavaGuidePanel() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          MySQL &amp; Java Spring Boot Reference
        </h2>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          This live web app persists directly to Cloud SQL PostgreSQL so it runs immediately in the
          browser preview. Below is the matching MySQL 8 DDL script and VS Code setup guide for a
          local Java 21 / Spring Boot / Thymeleaf deployment.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-base font-bold text-slate-900">
            1. MySQL 8 Schema Script (quizmaster)
          </h3>
          <button
            type="button"
            onClick={() => copyText('sql', MYSQL_SCHEMA_SQL)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copiedKey === 'sql' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedKey === 'sql' ? 'Copied' : 'Copy SQL'}
          </button>
        </div>
        <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed max-h-96">
          {MYSQL_SCHEMA_SQL}
        </pre>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-base font-bold text-slate-900">
            2. Spring Boot application.properties
          </h3>
          <button
            type="button"
            onClick={() => copyText('props', SPRING_PROPS)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copiedKey === 'props' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedKey === 'props' ? 'Copied' : 'Copy Config'}
          </button>
        </div>
        <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
          {SPRING_PROPS}
        </pre>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 text-sm text-slate-700">
        <h3 className="text-base font-bold text-slate-900">3. Running in VS Code</h3>
        <ol className="list-decimal list-inside space-y-2 leading-relaxed">
          <li>Install JDK 21, Maven 3.9+, MySQL 8, and the VS Code Extension Pack for Java + Spring Boot Extension Pack.</li>
          <li>Execute <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">docs/quizmaster-mysql-schema.sql</span> inside MySQL Workbench or the MySQL CLI to create the <span className="font-mono text-xs">quizmaster</span> database and all 7 tables.</li>
          <li>Export <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">MYSQL_PASSWORD</span> in your terminal before launching Spring Boot so database credentials never stay hardcoded.</li>
          <li>Run <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">mvn spring-boot:run</span> and open <span className="font-mono text-xs">http://localhost:8080</span> in your browser.</li>
        </ol>
      </div>
    </div>
  );
}
