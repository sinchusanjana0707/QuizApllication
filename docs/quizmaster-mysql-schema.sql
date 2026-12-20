-- Quiz Master – Online Quiz and Assessment System (AMC Engineering College)
-- MySQL 8 Reference Schema Script

CREATE DATABASE IF NOT EXISTS quizmaster
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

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
);

INSERT INTO subjects (name, code, description) VALUES
  ('Java', 'BCS401', 'Object-oriented design, JVM internals, collections, exception handling, and multithreading.'),
  ('Python', 'BCS402', 'Data structures, functions, generators, comprehensions, modules, and OOP.'),
  ('C', 'BCS301', 'Pointers, dynamic memory allocation, structs, bitwise operators, and compilation.'),
  ('DBMS', 'BCS403', 'Relational algebra, SQL joins, normalization, indexing, ACID transactions.'),
  ('Computer Networks', 'BCS502', 'OSI layers, TCP/UDP transport, IP subnetting, routing, DNS, and HTTP/TLS.'),
  ('Mathematics', 'BMAT201', 'Discrete structures, linear algebra, probability, calculus, and graph theory.');
