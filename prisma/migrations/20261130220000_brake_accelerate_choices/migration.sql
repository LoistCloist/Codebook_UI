-- Round 2 scenarios offer five actions: add brake and accelerate to the choice enum.
ALTER TYPE "choice" ADD VALUE 'brake' BEFORE 'maintain';
ALTER TYPE "choice" ADD VALUE 'accelerate' AFTER 'swerve_right';
