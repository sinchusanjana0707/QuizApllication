# Quiz Master — Local Java 21 / Spring Boot / MySQL 8 Setup (VS Code)

The interactive web app running in this workspace uses **React + TypeScript + Express + Cloud SQL (PostgreSQL via Drizzle ORM)** so it runs natively inside AI Studio's preview runtime.

If you want to run an equivalent **Java 21 / Spring Boot / Thymeleaf / MySQL 8** project locally in VS Code:

## 1. Prerequisites
- **JDK 21** (Eclipse Temurin or Oracle JDK 21)
- **Apache Maven 3.9+**
- **MySQL 8.0+** (Server + MySQL Workbench or CLI)
- **VS Code** with:
  - Extension Pack for Java
  - Spring Boot Extension Pack

## 2. Configure MySQL 8
1. Open MySQL Workbench or run `mysql -u root -p` in your terminal.
2. Execute `docs/quizmaster-mysql-schema.sql` to create the `quizmaster` database and all 7 tables (`users`, `subjects`, `quizzes`, `questions`, `options`, `results`, `quiz_history`) plus the 6 default subjects.

## 3. Spring Boot Configuration (`src/main/resources/application.properties`)
```properties
spring.application.name=quizmaster
spring.datasource.url=jdbc:mysql://localhost:3306/quizmaster?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
spring.datasource.username=root
spring.datasource.password=${MYSQL_PASSWORD}
spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false
spring.thymeleaf.cache=false
server.port=8080
```

## 4. Run in VS Code Terminal
```bash
export MYSQL_PASSWORD="your-local-mysql-password"
mvn spring-boot:run
```
(On Windows PowerShell: `$env:MYSQL_PASSWORD="your-local-mysql-password"; mvn spring-boot:run`.)

Open `http://localhost:8080` to test Student Registration/Login and Teacher Login & Quiz Management.
