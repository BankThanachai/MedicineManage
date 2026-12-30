-- failed sign-ins are recorded without a user
ALTER TABLE "AuditLog" ALTER COLUMN "userId" DROP NOT NULL;
