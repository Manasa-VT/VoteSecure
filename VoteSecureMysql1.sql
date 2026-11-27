ALTER USER 'votesecure_user'@'localhost'
IDENTIFIED BY 'Manasa.10%';

FLUSH PRIVILEGES;

SHOW CREATE TABLE voters;

CREATE TABLE admins (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

select * from admins;


USE votesecure_db;

CREATE TABLE IF NOT EXISTS parties (
    party_id INT AUTO_INCREMENT PRIMARY KEY,
    party_name VARCHAR(100) NOT NULL,
    party_symbol VARCHAR(100),
    UNIQUE KEY unique_party_name (party_name)
);

CREATE TABLE IF NOT EXISTS candidates (
    candidate_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    party_id INT,
    constituency_id INT,
    FOREIGN KEY (party_id) REFERENCES parties(party_id),
    FOREIGN KEY (constituency_id)
        REFERENCES constituencies(constituency_id)
);

CREATE TABLE IF NOT EXISTS elections (
    election_id INT AUTO_INCREMENT PRIMARY KEY,
    election_name VARCHAR(150) NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    status ENUM('UPCOMING','ACTIVE','COMPLETED')
        DEFAULT 'UPCOMING'
);

CREATE TABLE IF NOT EXISTS votes (
    vote_id INT AUTO_INCREMENT PRIMARY KEY,
    election_id INT NOT NULL,
    voter_id INT NOT NULL,
    candidate_id INT NOT NULL,
    voted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY one_vote_per_election (election_id, voter_id),
    FOREIGN KEY (election_id) REFERENCES elections(election_id),
    FOREIGN KEY (voter_id) REFERENCES voters(voter_id),
    FOREIGN KEY (candidate_id) REFERENCES candidates(candidate_id)
);

USE votesecure_db;

ALTER TABLE candidates
ADD COLUMN election_id INT NULL,
ADD CONSTRAINT fk_candidate_election
FOREIGN KEY (election_id)
REFERENCES elections(election_id);

show tables;

ALTER TABLE candidates
ADD COLUMN election_id INT NULL,
ADD CONSTRAINT fk_candidate_election
FOREIGN KEY (election_id) REFERENCES elections(election_id);

USE votesecure_db;
SELECT * FROM parties;

INSERT INTO parties (party_name, party_symbol)
VALUES
('Progressive Students Party', 'Book'),
('United Students Party', 'Star');

USE votesecure_db;

SELECT * FROM parties;

SELECT * FROM constituencies;

USE votesecure_db;
SELECT * FROM constituencies;

SELECT * FROM parties;


USE votesecure_db;

INSERT INTO candidates
(full_name, party_id, constituency_id, election_id)
VALUES
('Rahul Kumar', 1, 1, 1),
('Arjun Sharma', 2, 1, 1);

SELECT * FROM candidates;

USE votesecure_db;

SELECT * FROM voters WHERE voter_id = 1;

USE votesecure_db;

UPDATE voters
SET is_verified = 1,
    constituency_id = 1
WHERE voter_id = 1;

SELECT voter_id, full_name, email, is_verified, constituency_id
FROM voters
WHERE voter_id = 1;


USE votesecure_db;

UPDATE elections
SET status = 'ACTIVE'
WHERE election_id = 1;

SELECT * FROM elections;

USE votesecure_db;

SELECT voter_id, is_verified, constituency_id
FROM voters
WHERE voter_id = 1;

SELECT election_id, status, start_time, end_time
FROM elections
WHERE election_id = 1;


USE votesecure_db;

UPDATE voters
SET is_verified = 1,
    constituency_id = 1
WHERE voter_id = 1;


USE votesecure_db;

SELECT voter_id, full_name, email, is_verified, constituency_id
FROM voters
WHERE email = 'testvoter@gmail.com';


USE votesecure_db;

INSERT INTO elections
    (election_name, start_time, end_time, status)
VALUES
    ('College President Election 2026',
     '2026-12-01 09:00:00', '2026-12-01 17:00:00', 'UPCOMING'),

    ('Student Council Election 2026',
     '2026-12-02 09:00:00', '2026-12-02 17:00:00', 'UPCOMING'),

    ('Sports Captain Election 2026',
     '2026-12-03 09:00:00', '2026-12-03 17:00:00', 'UPCOMING'),

    ('Cultural Secretary Election 2026',
     '2026-12-04 09:00:00', '2026-12-04 17:00:00', 'UPCOMING'),

    ('Technical Club President Election 2026',
     '2026-12-05 09:00:00', '2026-12-05 17:00:00', 'UPCOMING'),

    ('Class Representative Election 2026',
     '2026-12-06 09:00:00', '2026-12-06 17:00:00', 'UPCOMING'),

    ('Library Committee Election 2026',
     '2026-12-07 09:00:00', '2026-12-07 17:00:00', 'UPCOMING'),

    ('Environmental Club Election 2026',
     '2026-12-08 09:00:00', '2026-12-08 17:00:00', 'UPCOMING'),

    ('Student Welfare Representative Election 2026',
     '2026-12-09 09:00:00', '2026-12-09 17:00:00', 'UPCOMING'),

    ('Hostel Representative Election 2026',
     '2026-12-10 09:00:00', '2026-12-10 17:00:00', 'UPCOMING');
     
     SELECT election_id, election_name, status
FROM elections
ORDER BY election_id DESC;

DELETE FROM elections
WHERE election_name IN (
    'College Student Election 2026',
    'College President Election 2026',
    'Student Council Election 2026',
    'Sports Captain Election 2026',
    'Cultural Secretary Election 2026',
    'Technical Club President Election 2026',
    'Class Representative Election 2026',
    'Library Committee Election 2026',
    'Environmental Club Election 2026',
    'Student Welfare Representative Election 2026',
    'Hostel Representative Election 2026'
);


DELETE FROM elections
WHERE election_id IN (
    SELECT election_id
    FROM (
        SELECT election_id
        FROM elections
        WHERE election_name LIKE '%College%'
           OR election_name LIKE '%Student Council%'
           OR election_name LIKE '%Sports Captain%'
           OR election_name LIKE '%Cultural Secretary%'
           OR election_name LIKE '%Technical Club%'
           OR election_name LIKE '%Class Representative%'
           OR election_name LIKE '%Library Committee%'
           OR election_name LIKE '%Environmental Club%'
           OR election_name LIKE '%Student Welfare%'
           OR election_name LIKE '%Hostel Representative%'
    ) AS old_elections
);


DELETE FROM elections
WHERE election_name LIKE '%College%'
   OR election_name LIKE '%Student Council%'
   OR election_name LIKE '%Sports Captain%'
   OR election_name LIKE '%Cultural Secretary%'
   OR election_name LIKE '%Technical Club%'
   OR election_name LIKE '%Class Representative%'
   OR election_name LIKE '%Library Committee%'
   OR election_name LIKE '%Environmental Club%'
   OR election_name LIKE '%Student Welfare%'
   OR election_name LIKE '%Hostel Representative%';
   
   SET SQL_SAFE_UPDATES = 0;
   
   DELETE FROM elections
WHERE election_name LIKE '%College%'
   OR election_name LIKE '%Student Council%'
   OR election_name LIKE '%Sports Captain%'
   OR election_name LIKE '%Cultural Secretary%'
   OR election_name LIKE '%Technical Club%'
   OR election_name LIKE '%Class Representative%'
   OR election_name LIKE '%Library Committee%'
   OR election_name LIKE '%Environmental Club%'
   OR election_name LIKE '%Student Welfare%'
   OR election_name LIKE '%Hostel Representative%';
   
   SELECT
    TABLE_NAME,
    COLUMN_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'votesecure_db'
  AND REFERENCED_TABLE_NAME IN ('elections', 'candidates');
  
  DELETE FROM votes
WHERE election_id IN (
    SELECT election_id
    FROM elections
    WHERE election_name LIKE '%College%'
       OR election_name LIKE '%Student Council%'
       OR election_name LIKE '%Sports Captain%'
       OR election_name LIKE '%Cultural Secretary%'
       OR election_name LIKE '%Technical Club%'
       OR election_name LIKE '%Class Representative%'
       OR election_name LIKE '%Library Committee%'
       OR election_name LIKE '%Environmental Club%'
       OR election_name LIKE '%Student Welfare%'
       OR election_name LIKE '%Hostel Representative%'
);



DELETE FROM candidates
WHERE election_id IN (
    SELECT election_id
    FROM elections
    WHERE election_name LIKE '%College%'
       OR election_name LIKE '%Student Council%'
       OR election_name LIKE '%Sports Captain%'
       OR election_name LIKE '%Cultural Secretary%'
       OR election_name LIKE '%Technical Club%'
       OR election_name LIKE '%Class Representative%'
       OR election_name LIKE '%Library Committee%'
       OR election_name LIKE '%Environmental Club%'
       OR election_name LIKE '%Student Welfare%'
       OR election_name LIKE '%Hostel Representative%'
);


DELETE FROM elections
WHERE election_name LIKE '%College%'
   OR election_name LIKE '%Student Council%'
   OR election_name LIKE '%Sports Captain%'
   OR election_name LIKE '%Cultural Secretary%'
   OR election_name LIKE '%Technical Club%'
   OR election_name LIKE '%Class Representative%'
   OR election_name LIKE '%Library Committee%'
   OR election_name LIKE '%Environmental Club%'
   OR election_name LIKE '%Student Welfare%'
   OR election_name LIKE '%Hostel Representative%';
   
   SELECT * FROM elections;
   
   
   INSERT INTO elections
(election_name, start_time, end_time, status)
VALUES
('Bengaluru Urban District Panchayat Election 2026',
 '2026-12-01 09:00:00', '2026-12-01 17:00:00', 'UPCOMING'),

('Mysuru District Panchayat Election 2026',
 '2026-12-02 09:00:00', '2026-12-02 17:00:00', 'UPCOMING'),

('Mandya District Panchayat Election 2026',
 '2026-12-03 09:00:00', '2026-12-03 17:00:00', 'UPCOMING'),

('Tumakuru District Panchayat Election 2026',
 '2026-12-04 09:00:00', '2026-12-04 17:00:00', 'UPCOMING'),

('Hassan District Panchayat Election 2026',
 '2026-12-05 09:00:00', '2026-12-05 17:00:00', 'UPCOMING'),

('Belagavi District Panchayat Election 2026',
 '2026-12-06 09:00:00', '2026-12-06 17:00:00', 'UPCOMING'),

('Dharwad District Panchayat Election 2026',
 '2026-12-07 09:00:00', '2026-12-07 17:00:00', 'UPCOMING'),

('Shivamogga District Panchayat Election 2026',
 '2026-12-08 09:00:00', '2026-12-08 17:00:00', 'UPCOMING'),

('Udupi District Panchayat Election 2026',
 '2026-12-09 09:00:00', '2026-12-09 17:00:00', 'UPCOMING'),

('Dakshina Kannada District Panchayat Election 2026',
 '2026-12-10 09:00:00', '2026-12-10 17:00:00', 'UPCOMING');
 
 
 SELECT election_id, election_name, status
FROM elections
ORDER BY election_id DESC;

DESCRIBE candidates;


SELECT * FROM parties;

SELECT * FROM constituencies;


SELECT election_id, election_name
FROM elections
ORDER BY election_id;

SELECT * FROM districts;
DESCRIBE constituencies;

INSERT INTO districts (district_name, state_name)
VALUES
('Bengaluru Urban', 'Karnataka'),
('Mandya', 'Karnataka'),
('Tumakuru', 'Karnataka'),
('Hassan', 'Karnataka'),
('Belagavi', 'Karnataka'),
('Dharwad', 'Karnataka'),
('Shivamogga', 'Karnataka'),
('Udupi', 'Karnataka'),
('Dakshina Kannada', 'Karnataka');

SELECT * FROM districts;




INSERT INTO constituencies (constituency_name, district_id)
VALUES
-- Mysuru (1)
('Mysuru North', 1),
('Mysuru South', 1),
('Mysuru East', 1),

-- Bengaluru Urban (2)
('Bengaluru North', 2),
('Bengaluru South', 2),
('Bengaluru Central', 2),

-- Mandya (3)
('Mandya North', 3),
('Mandya South', 3),
('Maddur', 3),

-- Tumakuru (4)
('Tumakuru North', 4),
('Tumakuru South', 4),
('Sira', 4),

-- Hassan (5)
('Hassan North', 5),
('Hassan South', 5),
('Arasikere', 5),

-- Belagavi (6)
('Belagavi North', 6),
('Belagavi South', 6),
('Gokak', 6),

-- Dharwad (7)
('Dharwad North', 7),
('Dharwad South', 7),
('Hubballi', 7),

-- Shivamogga (8)
('Shivamogga North', 8),
('Shivamogga South', 8),
('Sagar', 8),

-- Udupi (9)
('Udupi North', 9),
('Udupi South', 9),
('Kundapura', 9),

-- Dakshina Kannada (10)
('Mangaluru North', 10),
('Mangaluru South', 10),
('Puttur', 10);

SELECT * FROM constituencies
ORDER BY district_id, constituency_id;

SELECT *
FROM candidates
WHERE constituency_id IN (5, 6, 7);


DELETE FROM constituencies
WHERE constituency_id IN (5, 6, 7);


SELECT * FROM constituencies
ORDER BY district_id, constituency_id;


SELECT constituency_id, constituency_name, district_id
FROM constituencies
ORDER BY constituency_id;


INSERT INTO candidates
(full_name, party_id, constituency_id, election_id)

SELECT
    CONCAT('Candidate A - ', c.constituency_name),
    1,
    c.constituency_id,
    CASE d.district_name
        WHEN 'Bengaluru Urban' THEN 13
        WHEN 'Mysuru' THEN 14
        WHEN 'Mandya' THEN 15
        WHEN 'Tumakuru' THEN 16
        WHEN 'Hassan' THEN 17
        WHEN 'Belagavi' THEN 18
        WHEN 'Dharwad' THEN 19
        WHEN 'Shivamogga' THEN 20
        WHEN 'Udupi' THEN 21
        WHEN 'Dakshina Kannada' THEN 22
    END
FROM constituencies c
JOIN districts d ON c.district_id = d.district_id

UNION ALL

SELECT
    CONCAT('Candidate B - ', c.constituency_name),
    2,
    c.constituency_id,
    CASE d.district_name
        WHEN 'Bengaluru Urban' THEN 13
        WHEN 'Mysuru' THEN 14
        WHEN 'Mandya' THEN 15
        WHEN 'Tumakuru' THEN 16
        WHEN 'Hassan' THEN 17
        WHEN 'Belagavi' THEN 18
        WHEN 'Dharwad' THEN 19
        WHEN 'Shivamogga' THEN 20
        WHEN 'Udupi' THEN 21
        WHEN 'Dakshina Kannada' THEN 22
    END
FROM constituencies c
JOIN districts d ON c.district_id = d.district_id;


SELECT
    c.candidate_id,
    c.full_name,
    p.party_name,
    co.constituency_name,
    e.election_name
FROM candidates c
JOIN parties p ON c.party_id = p.party_id
JOIN constituencies co ON c.constituency_id = co.constituency_id
JOIN elections e ON c.election_id = e.election_id
ORDER BY c.election_id, c.constituency_id;


SELECT * FROM candidates;

SELECT
    d.district_id,
    d.district_name,
    e.election_id,
    e.election_name
FROM districts d
LEFT JOIN elections e
ON e.election_name LIKE CONCAT('%', d.district_name, '%')
ORDER BY d.district_id;


INSERT INTO candidates
(full_name, party_id, constituency_id, election_id)

SELECT
    CONCAT('Candidate A - ', c.constituency_name),
    1,
    c.constituency_id,
    d.district_id + 12
FROM constituencies c
JOIN districts d ON c.district_id = d.district_id

UNION ALL

SELECT
    CONCAT('Candidate B - ', c.constituency_name),
    2,
    c.constituency_id,
    d.district_id + 12
FROM constituencies c
JOIN districts d ON c.district_id = d.district_id;

SELECT COUNT(*) AS total_candidates
FROM candidates;


SELECT * FROM candidates
ORDER BY election_id, constituency_id;



UPDATE candidates c
JOIN constituencies co
    ON c.constituency_id = co.constituency_id
JOIN districts d
    ON co.district_id = d.district_id
SET c.election_id =
    CASE d.district_name
        WHEN 'Bengaluru Urban' THEN 13
        WHEN 'Mysuru' THEN 14
        WHEN 'Mandya' THEN 15
        WHEN 'Tumakuru' THEN 16
        WHEN 'Hassan' THEN 17
        WHEN 'Belagavi' THEN 18
        WHEN 'Dharwad' THEN 19
        WHEN 'Shivamogga' THEN 20
        WHEN 'Udupi' THEN 21
        WHEN 'Dakshina Kannada' THEN 22
    END
WHERE c.candidate_id > 0;


SELECT
    c.full_name,
    co.constituency_name,
    e.election_name
FROM candidates c
JOIN constituencies co ON c.constituency_id = co.constituency_id
JOIN elections e ON c.election_id = e.election_id
ORDER BY c.election_id, c.constituency_id;



SELECT election_id, election_name
FROM elections
ORDER BY election_id;

SELECT election_id, COUNT(*) AS candidate_count
FROM candidates
GROUP BY election_id
ORDER BY election_id;

SELECT election_id, COUNT(*) AS vote_count
FROM votes
GROUP BY election_id
ORDER BY election_id;