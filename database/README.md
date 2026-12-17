# matching user 
SELECT
    id,
    username,
    email,
    status,
    is_active,
    created_at
FROM TINKER.USERS
ORDER BY created_at DESC;