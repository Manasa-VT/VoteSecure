                                                          
USE votesecure_db;

-- Temporarily disable foreign-key checks
SET FOREIGN_KEY_CHECKS = 0;

START TRANSACTION;

-- Step 1: Update all candidate election references
UPDATE candidates
SET election_id = CASE election_id
    WHEN 13 THEN 1
    WHEN 14 THEN 2
    WHEN 15 THEN 3
    WHEN 16 THEN 4
    WHEN 17 THEN 5
    WHEN 18 THEN 6
    WHEN 19 THEN 7
    WHEN 20 THEN 8
    WHEN 21 THEN 9
    WHEN 22 THEN 10
END
WHERE election_id BETWEEN 13 AND 22;

-- Step 2: Renumber the elections
UPDATE elections
SET election_id = CASE election_id
    WHEN 13 THEN 1
    WHEN 14 THEN 2
    WHEN 15 THEN 3
    WHEN 16 THEN 4
    WHEN 17 THEN 5
    WHEN 18 THEN 6
    WHEN 19 THEN 7
    WHEN 20 THEN 8
    WHEN 21 THEN 9
    WHEN 22 THEN 10
END
WHERE election_id BETWEEN 13 AND 22;

COMMIT;

-- Re-enable foreign-key checks
SET FOREIGN_KEY_CHECKS = 1;

-- Set the next election ID
ALTER TABLE elections AUTO_INCREMENT = 11;

-- Verify election IDs
SELECT election_id, election_name
FROM elections
ORDER BY election_id;

-- Verify candidate counts
SELECT election_id, COUNT(*) AS candidate_count
FROM candidates
GROUP BY election_id
ORDER BY election_id;
