-- Emergency mode (Prompt 4.4): volunteers read and answer "Check on someone" requests.
-- On its own, because a new enum value can't be used in the same transaction that adds it.
ALTER TYPE "user_role" ADD VALUE 'volunteer';
